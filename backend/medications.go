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
}

func isInt(f float64) bool { return f == float64(int64(f)) }

// validate confere os campos e devolve um Medication pronto para gravar.
func (b medicationBody) validate() (*Medication, error) {
	name := trimmed(b.Name, 120)
	if name == "" {
		return nil, httpErr(http.StatusBadRequest, "Informe o nome do medicamento.")
	}

	typ := "comprimido"
	if b.Type != nil {
		typ = *b.Type
	}
	if !contains(medicationTypes, typ) {
		return nil, httpErr(http.StatusBadRequest, "Tipo de medicamento invalido.")
	}

	quantity, unitsPerDose := 0.0, 1.0
	if b.Quantity != nil {
		quantity = *b.Quantity
	}
	if b.UnitsPerDose != nil {
		unitsPerDose = *b.UnitsPerDose
	}
	if !isInt(quantity) || quantity < 0 {
		return nil, httpErr(http.StatusBadRequest, "A quantidade deve ser um numero inteiro maior ou igual a zero.")
	}
	if !isInt(unitsPerDose) || unitsPerDose < 1 {
		return nil, httpErr(http.StatusBadRequest, "Unidades por dose deve ser ao menos 1.")
	}

	if len(b.Times) == 0 {
		return nil, httpErr(http.StatusBadRequest, "Informe ao menos um horario.")
	}
	for _, t := range b.Times {
		if !timeRE.MatchString(t) {
			return nil, httpErr(http.StatusBadRequest, "Horario invalido (use HH:MM).")
		}
	}
	times := slices.Clone(b.Times)
	slices.Sort(times)
	times = slices.Compact(times)

	start, err := requireDate(b.StartDate, "startDate")
	if err != nil {
		return nil, err
	}
	var end *string
	if b.EndDate != "" {
		e, err := requireDate(b.EndDate, "endDate")
		if err != nil {
			return nil, err
		}
		if e < start {
			return nil, httpErr(http.StatusBadRequest, "A data de termino nao pode ser anterior ao inicio.")
		}
		end = &e
	}

	return &Medication{
		Name: name, Type: typ, Dosage: trimmed(b.Dosage, 60),
		Quantity: int(quantity), UnitsPerDose: int(unitsPerDose),
		Times: times, StartDate: start, EndDate: end,
		Notes: nullIfEmpty(trimmed(b.Notes, 500)), Active: true,
	}, nil
}

func (s *Server) listMedications(w http.ResponseWriter, r *http.Request) error {
	rows, err := s.db.QueryContext(r.Context(),
		"SELECT "+medicationCols+" FROM medicamentos WHERE userId = ? ORDER BY name ASC", userID(r))
	if err != nil {
		return err
	}
	defer rows.Close()

	views := make([]MedicationView, 0)
	for rows.Next() {
		m, err := scanMedication(rows)
		if err != nil {
			return err
		}
		views = append(views, m.View())
	}
	if err := rows.Err(); err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, views)
	return nil
}

func (s *Server) createMedication(w http.ResponseWriter, r *http.Request) error {
	var body medicationBody
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	m, err := body.validate()
	if err != nil {
		return err
	}
	times, _ := json.Marshal(m.Times)
	res, err := s.db.ExecContext(r.Context(),
		`INSERT INTO medicamentos (userId, name, type, dosage, quantity, unitsPerDose, times, startDate, endDate, notes, active)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
		userID(r), m.Name, m.Type, m.Dosage, m.Quantity, m.UnitsPerDose, string(times), m.StartDate, m.EndDate, m.Notes)
	if err != nil {
		return err
	}
	m.ID, _ = res.LastInsertId()
	writeJSON(w, http.StatusCreated, m.View())
	return nil
}

func (s *Server) updateMedication(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r, "Medicamento nao encontrado.")
	if err != nil {
		return err
	}
	current, err := s.findMedication(r.Context(), s.db, userID(r), id)
	if err != nil {
		return err
	}
	var body medicationBody
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	m, err := body.validate()
	if err != nil {
		return err
	}
	times, _ := json.Marshal(m.Times)
	_, err = s.db.ExecContext(r.Context(),
		`UPDATE medicamentos SET name = ?, type = ?, dosage = ?, quantity = ?, unitsPerDose = ?,
		 times = ?, startDate = ?, endDate = ?, notes = ? WHERE id = ?`,
		m.Name, m.Type, m.Dosage, m.Quantity, m.UnitsPerDose, string(times), m.StartDate, m.EndDate, m.Notes, current.ID)
	if err != nil {
		return err
	}
	m.ID, m.Active = current.ID, current.Active
	writeJSON(w, http.StatusOK, m.View())
	return nil
}

func (s *Server) deleteMedication(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r, "Medicamento nao encontrado.")
	if err != nil {
		return err
	}
	m, err := s.findMedication(r.Context(), s.db, userID(r), id)
	if err != nil {
		return err
	}
	// as doses somem junto (ON DELETE CASCADE)
	if _, err := s.db.ExecContext(r.Context(), "DELETE FROM medicamentos WHERE id = ?", m.ID); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

// restockMedication soma unidades ao estoque.
func (s *Server) restockMedication(w http.ResponseWriter, r *http.Request) error {
	id, err := pathID(r, "Medicamento nao encontrado.")
	if err != nil {
		return err
	}
	m, err := s.findMedication(r.Context(), s.db, userID(r), id)
	if err != nil {
		return err
	}
	var body struct {
		Amount *float64 `json:"amount"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	if body.Amount == nil || !isInt(*body.Amount) || *body.Amount < 1 || *body.Amount > 10000 {
		return httpErr(http.StatusBadRequest, "Informe uma quantidade valida para repor.")
	}
	m.Quantity += int(*body.Amount)
	if _, err := s.db.ExecContext(r.Context(), "UPDATE medicamentos SET quantity = ? WHERE id = ?", m.Quantity, m.ID); err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, m.View())
	return nil
}
