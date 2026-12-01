package main

import (
	"encoding/json"
	"net/http"
	"slices"
)

type medicationBody struct {
	Name         string   `json:"name"`
	Type         *string  `json:"type"`
	Dosage       string   `json:"dosage"`
	Quantity     *float64 `json:"quantity"`
	UnitsPerDose *float64 `json:"unitsPerDose"`
	Times        []string `json:"times"`
	StartDate    string   `json:"startDate"`
	EndDate      string   `json:"endDate"`
	Notes        string   `json:"notes"`
	MinStock     *float64 `json:"minStock"`
	Today        string   `json:"today"`
}

func isInt(f float64) bool { return f == float64(int64(f)) }

// validate confere os campos e devolve um Medication pronto para gravar.
func (body medicationBody) validate() (*Medication, error) {
	name := trimmed(body.Name, 120)
	if name == "" {
		return nil, httpErr(http.StatusBadRequest, "Informe o nome do medicamento.")
	}

	typ := "comprimido"
	if body.Type != nil {
		typ = *body.Type
	}
	if !contains(medicationTypes, typ) {
		return nil, httpErr(http.StatusBadRequest, "Tipo de medicamento invalido.")
	}

	quantity, unitsPerDose := 0.0, 1.0
	if body.Quantity != nil {
		quantity = *body.Quantity
	}
	if body.UnitsPerDose != nil {
		unitsPerDose = *body.UnitsPerDose
	}
	if !isInt(quantity) || quantity < 0 {
		return nil, httpErr(http.StatusBadRequest, "A quantidade deve ser um numero inteiro maior ou igual a zero.")
	}
	if !isInt(unitsPerDose) || unitsPerDose < 1 {
		return nil, httpErr(http.StatusBadRequest, "Unidades por dose deve ser ao menos 1.")
	}

	minStock := 0.0
	if body.MinStock != nil {
		minStock = *body.MinStock
	}
	if !isInt(minStock) || minStock < 0 {
		return nil, httpErr(http.StatusBadRequest, "O estoque minimo deve ser um numero inteiro maior ou igual a zero.")
	}

	if len(body.Times) == 0 {
		return nil, httpErr(http.StatusBadRequest, "Informe ao menos um horario.")
	}
	for _, t := range body.Times {
		if !timeRE.MatchString(t) {
			return nil, httpErr(http.StatusBadRequest, "Horario invalido (use HH:MM).")
		}
	}
	times := slices.Clone(body.Times)
	slices.Sort(times)
	times = slices.Compact(times)

	start, err := requireDate(body.StartDate, "startDate")
	if err != nil {
		return nil, err
	}
	var end *string
	if body.EndDate != "" {
		e, err := requireDate(body.EndDate, "endDate")
		if err != nil {
			return nil, err
		}
		if e < start {
			return nil, httpErr(http.StatusBadRequest, "A data de termino nao pode ser anterior ao inicio.")
		}
		end = &e
	}

	return &Medication{
		Name: name, Type: typ, Dosage: trimmed(body.Dosage, 60),
		Quantity: int(quantity), UnitsPerDose: int(unitsPerDose), MinStock: int(minStock),
		Times: times, StartDate: start, EndDate: end,
		Notes: nullIfEmpty(trimmed(body.Notes, 500)), Active: true,
	}, nil
}

func (server *Server) listMedications(response http.ResponseWriter, request *http.Request) error {
	rows, err := server.db.QueryContext(request.Context(),
		"SELECT "+medicationCols+" FROM medicamentos WHERE userId = ? ORDER BY name ASC", userID(request))
	if err != nil {
		return err
	}
	defer rows.Close()

	views := make([]MedicationView, 0)
	for rows.Next() {
		medication, err := scanMedication(rows)
		if err != nil {
			return err
		}
		views = append(views, medication.View())
	}
	if err := rows.Err(); err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, views)
	return nil
}

func (server *Server) createMedication(response http.ResponseWriter, request *http.Request) error {
	var body medicationBody
	if err := decodeJSON(response, request, &body); err != nil {
		return err
	}
	medication, err := body.validate()
	if err != nil {
		return err
	}
	times, _ := json.Marshal(medication.Times)
	res, err := server.db.ExecContext(request.Context(),
		`INSERT INTO medicamentos (userId, name, type, dosage, quantity, unitsPerDose, times, startDate, endDate, notes, active, minStock)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
		userID(request), medication.Name, medication.Type, medication.Dosage, medication.Quantity, medication.UnitsPerDose, string(times), medication.StartDate, medication.EndDate, medication.Notes, medication.MinStock)
	if err != nil {
		return err
	}
	medication.ID, _ = res.LastInsertId()
	writeJSON(response, http.StatusCreated, medication.View())
	return nil
}

func (server *Server) updateMedication(response http.ResponseWriter, request *http.Request) error {
	id, err := pathID(request, "Medicamento nao encontrado.")
	if err != nil {
		return err
	}
	ctx, uid := request.Context(), userID(request)
	if _, err := server.findMedication(ctx, server.db, uid, id); err != nil {
		return err
	}
	var body medicationBody
	if err := decodeJSON(response, request, &body); err != nil {
		return err
	}
	medication, err := body.validate()
	if err != nil {
		return err
	}
	today, err := clientToday(body.Today)
	if err != nil {
		return err
	}

	tx, err := server.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	current, err := server.findMedication(ctx, tx, uid, id)
	if err != nil {
		return err
	}
	// cliente antigo sem o campo nao apaga o estoque minimo
	if body.MinStock == nil {
		medication.MinStock = current.MinStock
	}
	since := current.ScheduleSince
	if !slices.Equal(current.Times, medication.Times) {
		if err := freezePast(ctx, tx, current, today); err != nil {
			return err
		}
		since = &today
	}
	times, _ := json.Marshal(medication.Times)
	_, err = tx.ExecContext(ctx,
		`UPDATE medicamentos SET name = ?, type = ?, dosage = ?, quantity = ?, unitsPerDose = ?,
		 times = ?, startDate = ?, endDate = ?, notes = ?, minStock = ?, scheduleSince = ? WHERE id = ?`,
		medication.Name, medication.Type, medication.Dosage, medication.Quantity, medication.UnitsPerDose, string(times), medication.StartDate, medication.EndDate, medication.Notes,
		medication.MinStock, since, current.ID)
	if err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	medication.ID, medication.Active, medication.ScheduleSince = current.ID, current.Active, since
	writeJSON(response, http.StatusOK, medication.View())
	return nil
}

func (server *Server) deleteMedication(response http.ResponseWriter, request *http.Request) error {
	id, err := pathID(request, "Medicamento nao encontrado.")
	if err != nil {
		return err
	}
	medication, err := server.findMedication(request.Context(), server.db, userID(request), id)
	if err != nil {
		return err
	}
	// as doses somem junto (ON DELETE CASCADE)
	if _, err := server.db.ExecContext(request.Context(), "DELETE FROM medicamentos WHERE id = ?", medication.ID); err != nil {
		return err
	}
	response.WriteHeader(http.StatusNoContent)
	return nil
}

// restockMedication soma unidades ao estoque.
func (server *Server) restockMedication(response http.ResponseWriter, request *http.Request) error {
	id, err := pathID(request, "Medicamento nao encontrado.")
	if err != nil {
		return err
	}
	ctx, uid := request.Context(), userID(request)
	if _, err := server.findMedication(ctx, server.db, uid, id); err != nil {
		return err
	}
	var body struct {
		Amount *float64 `json:"amount"`
	}
	if err := decodeJSON(response, request, &body); err != nil {
		return err
	}
	if body.Amount == nil || !isInt(*body.Amount) || *body.Amount < 1 || *body.Amount > 10000 {
		return httpErr(http.StatusBadRequest, "Informe uma quantidade valida para repor.")
	}

	// ler e gravar na mesma transacao: reposicoes e doses simultaneas nao se sobrescrevem
	tx, err := server.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	medication, err := server.findMedication(ctx, tx, uid, id)
	if err != nil {
		return err
	}
	medication.Quantity += int(*body.Amount)
	if _, err := tx.ExecContext(ctx, "UPDATE medicamentos SET quantity = ? WHERE id = ?", medication.Quantity, medication.ID); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, medication.View())
	return nil
}
