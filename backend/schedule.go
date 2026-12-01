package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"sort"
	"strconv"
	"time"
)

// Clock e o "relogio" do cliente: evita problemas de fuso horario no servidor.
type Clock struct {
	Today string // AAAA-MM-DD
	Now   string // HH:MM
}

type ScheduledDose struct {
	MedicationID int64   `json:"medicationId"`
	Name         string  `json:"name"`
	Dosage       string  `json:"dosage"`
	Type         string  `json:"type"`
	Date         string  `json:"date"`
	Time         string  `json:"time"`
	Period       string  `json:"period"`
	Status       string  `json:"status"` // pending | taken | skipped | missed | snoozed
	Overdue      bool    `json:"overdue"`
	TakenAt      *string `json:"takenAt"`
	Units        int     `json:"units"`        // unidades por administracao
	SnoozedUntil *string `json:"snoozedUntil"` // HH:MM, quando adiada
}

func periodOf(hhmm string) string {
	hour, _ := strconv.Atoi(hhmm[:2])
	switch {
	case hour < 12:
		return "manha"
	case hour < 18:
		return "tarde"
	}
	return "noite"
}

func addDays(date string, amount int) string {
	t, _ := time.Parse("2006-01-02", date)
	return t.AddDate(0, 0, amount).Format("2006-01-02")
}

func eachDay(from, to string) []string {
	days := []string{}
	for d := from; d <= to; d = addDays(d, 1) {
		days = append(days, d)
	}
	return days
}

func clockFrom(request *http.Request) (Clock, error) {
	today, err := requireDate(request.URL.Query().Get("today"), "today")
	if err != nil {
		return Clock{}, err
	}
	now := request.URL.Query().Get("now")
	if !timeRE.MatchString(now) {
		return Clock{}, httpErr(http.StatusBadRequest, `Parametro "now" deve ser HH:MM.`)
	}
	return Clock{Today: today, Now: now}, nil
}

func daysParam(request *http.Request, fallback int) (int, error) {
	days := fallback
	if raw := request.URL.Query().Get("days"); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil {
			n = 0
		}
		days = n
	}
	if days < 1 || days > 90 {
		return 0, httpErr(http.StatusBadRequest, `Parametro "days" deve estar entre 1 e 90.`)
	}
	return days, nil
}

// scheduleRange monta a agenda de doses a partir dos medicamentos (horarios + periodo de uso)
// e dos registros de doses ja marcadas.
func (server *Server) scheduleRange(ctx context.Context, userID int64, from, to string, clock Clock) ([]ScheduledDose, error) {
	medRows, err := server.db.QueryContext(ctx,
		"SELECT "+medicationCols+" FROM medicamentos WHERE userId = ? AND active = 1", userID)
	if err != nil {
		return nil, err
	}
	defer medRows.Close()
	var meds []*Medication
	for medRows.Next() {
		m, err := scanMedication(medRows)
		if err != nil {
			return nil, err
		}
		meds = append(meds, m)
	}
	if err := medRows.Err(); err != nil {
		return nil, err
	}

	type logKey struct {
		medID      int64
		date, hhmm string
	}
	type log struct {
		status       string
		takenAt      sql.NullString
		snoozedUntil sql.NullString
	}
	logRows, err := server.db.QueryContext(ctx,
		"SELECT medicationId, date, time, status, takenAt, snoozedUntil FROM doses WHERE userId = ? AND date BETWEEN ? AND ?",
		userID, from, to)
	if err != nil {
		return nil, err
	}
	defer logRows.Close()
	logs := map[logKey]log{}
	for logRows.Next() {
		var k logKey
		var l log
		if err := logRows.Scan(&k.medID, &k.date, &k.hhmm, &l.status, &l.takenAt, &l.snoozedUntil); err != nil {
			return nil, err
		}
		logs[k] = l
	}
	if err := logRows.Err(); err != nil {
		return nil, err
	}

	doses := make([]ScheduledDose, 0)
	add := func(med *Medication, date, hhmm string, l log, logged bool) {
		d := ScheduledDose{
			MedicationID: med.ID, Name: med.Name, Dosage: med.Dosage, Type: med.Type,
			Date: date, Time: hhmm, Period: periodOf(hhmm), Units: med.UnitsPerDose,
		}
		switch {
		case logged && l.status == "snoozed" && date < clock.Today:
			d.Status = "missed" // adiada e nunca registrada
		case logged:
			d.Status = l.status
		case date < clock.Today:
			d.Status = "missed"
		default:
			d.Status = "pending"
		}
		if l.takenAt.Valid {
			d.TakenAt = &l.takenAt.String
		}
		dueAt := hhmm
		if d.Status == "snoozed" && l.snoozedUntil.Valid {
			d.SnoozedUntil = &l.snoozedUntil.String
			dueAt = l.snoozedUntil.String
		}
		d.Overdue = (d.Status == "pending" || d.Status == "snoozed") && date == clock.Today && dueAt < clock.Now
		doses = append(doses, d)
	}

	for _, date := range eachDay(from, to) {
		for _, med := range meds {
			for _, hhmm := range med.Times {
				if !med.HasSlot(date, hhmm) {
					continue
				}
				k := logKey{med.ID, date, hhmm}
				l, logged := logs[k]
				add(med, date, hhmm, l, logged)
				delete(logs, k)
			}
		}
	}
	// registros de horarios antigos continuam no historico
	byID := make(map[int64]*Medication, len(meds))
	for _, med := range meds {
		byID[med.ID] = med
	}
	for k, l := range logs {
		if med := byID[k.medID]; med != nil {
			add(med, k.date, k.hhmm, l, true)
		}
	}
	sort.Slice(doses, func(i, j int) bool {
		a, b := doses[i], doses[j]
		if a.Date+a.Time != b.Date+b.Time {
			return a.Date+a.Time < b.Date+b.Time
		}
		return a.MedicationID < b.MedicationID
	})
	return doses, nil
}

// freezePast grava como esquecidas as doses passadas (ate 90 dias) sem registro,
// para uma troca de horarios nao reescrever o historico.
func freezePast(ctx context.Context, tx *sql.Tx, med *Medication, today string) error {
	from := max(med.StartDate, addDays(today, -90))
	for _, date := range eachDay(from, addDays(today, -1)) {
		for _, hhmm := range med.Times {
			if !med.HasSlot(date, hhmm) {
				continue
			}
			if _, err := tx.ExecContext(ctx,
				`INSERT OR IGNORE INTO doses (userId, medicationId, date, time, status) VALUES (?, ?, ?, ?, 'missed')`,
				med.UserID, med.ID, date, hhmm); err != nil {
				return err
			}
		}
	}
	return nil
}

// getSchedule: agenda de um dia.
func (server *Server) getSchedule(response http.ResponseWriter, request *http.Request) error {
	clock, err := clockFrom(request)
	if err != nil {
		return err
	}
	date := clock.Today
	if raw := request.URL.Query().Get("date"); raw != "" {
		if date, err = requireDate(raw, "date"); err != nil {
			return err
		}
	}
	doses, err := server.scheduleRange(request.Context(), userID(request), date, date, clock)
	if err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, doses)
	return nil
}

// markDose marca a dose como tomada / pulada ou volta para pendente; o estoque acompanha.
func (server *Server) markDose(response http.ResponseWriter, request *http.Request) error {
	var body struct {
		MedicationID *float64 `json:"medicationId"`
		Date         string   `json:"date"`
		Time         string   `json:"time"`
		Status       string   `json:"status"`
		SnoozedUntil string   `json:"snoozedUntil"`
		Today        string   `json:"today"`
	}
	if err := decodeJSON(response, request, &body); err != nil {
		return err
	}
	date, err := requireDate(body.Date, "date")
	if err != nil {
		return err
	}
	status := body.Status
	if !contains([]string{"taken", "skipped", "snoozed", "pending"}, status) {
		return httpErr(http.StatusBadRequest, "Status deve ser taken, skipped, snoozed ou pending.")
	}
	var snoozedUntil *string
	if status == "snoozed" {
		if !timeRE.MatchString(body.SnoozedUntil) {
			return httpErr(http.StatusBadRequest, "Informe o novo horario da dose adiada (HH:MM).")
		}
		snoozedUntil = &body.SnoozedUntil
	}
	today, err := clientToday(body.Today)
	if err != nil {
		return err
	}
	if date > today {
		return httpErr(http.StatusBadRequest, "Doses futuras so podem ser registradas no proprio dia.")
	}
	if body.MedicationID == nil {
		return httpErr(http.StatusNotFound, "Medicamento nao encontrado.")
	}

	ctx, uid := request.Context(), userID(request)
	tx, err := server.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	med, err := server.findMedication(ctx, tx, uid, int64(*body.MedicationID))
	if err != nil {
		return err
	}
	var existingID int64
	var existingStatus string
	var existingTakenAt sql.NullString
	var existingUnits sql.NullInt64
	err = tx.QueryRowContext(ctx,
		"SELECT id, status, takenAt, unitsDeducted FROM doses WHERE medicationId = ? AND date = ? AND time = ?",
		med.ID, date, body.Time).Scan(&existingID, &existingStatus, &existingTakenAt, &existingUnits)
	exists := err == nil
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	// um registro antigo continua editavel mesmo que o horario tenha mudado
	if !exists && !med.HasSlot(date, body.Time) {
		return httpErr(http.StatusBadRequest, "Essa dose nao existe na agenda desse dia.")
	}
	wasTaken := exists && existingStatus == "taken"
	willBeTaken := status == "taken"

	// o estoque acompanha as doses tomadas e devolve exatamente o que saiu
	quantity := med.Quantity
	var takenAt *string
	var units *int64
	switch {
	case willBeTaken && wasTaken: // marcar de novo mantem o registro original
		if existingTakenAt.Valid {
			takenAt = &existingTakenAt.String
		}
		if existingUnits.Valid {
			units = &existingUnits.Int64
		}
	case willBeTaken:
		now := toISO(time.Now())
		takenAt = &now
		used := int64(min(quantity, med.UnitsPerDose))
		units = &used
		quantity -= int(used)
	case wasTaken:
		if existingUnits.Valid {
			quantity += int(existingUnits.Int64)
		} else { // registro anterior a esta versao
			quantity += med.UnitsPerDose
		}
	}

	switch {
	case status == "pending":
		if exists {
			_, err = tx.ExecContext(ctx, "DELETE FROM doses WHERE id = ?", existingID)
		}
	case exists:
		_, err = tx.ExecContext(ctx,
			"UPDATE doses SET status = ?, takenAt = ?, snoozedUntil = ?, unitsDeducted = ? WHERE id = ?",
			status, takenAt, snoozedUntil, units, existingID)
	default:
		_, err = tx.ExecContext(ctx,
			`INSERT INTO doses (userId, medicationId, date, time, status, takenAt, snoozedUntil, unitsDeducted)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			uid, med.ID, date, body.Time, status, takenAt, snoozedUntil, units)
	}
	if err != nil {
		return err
	}
	if quantity != med.Quantity {
		med.Quantity = quantity
		if _, err := tx.ExecContext(ctx, "UPDATE medicamentos SET quantity = ? WHERE id = ?", med.Quantity, med.ID); err != nil {
			return err
		}
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, map[string]any{"medication": med.View()})
	return nil
}

// rangeFromQuery le today/now/days e devolve as doses dos ultimos N dias.
func (server *Server) recentDoses(request *http.Request, defaultDays int) ([]ScheduledDose, error) {
	clock, err := clockFrom(request)
	if err != nil {
		return nil, err
	}
	days, err := daysParam(request, defaultDays)
	if err != nil {
		return nil, err
	}
	return server.scheduleRange(request.Context(), userID(request), addDays(clock.Today, -(days-1)), clock.Today, clock)
}

// getHistory: ultimos N dias, sem doses em aberto, da mais recente para a mais antiga.
func (server *Server) getHistory(response http.ResponseWriter, request *http.Request) error {
	doses, err := server.recentDoses(request, 14)
	if err != nil {
		return err
	}
	history := make([]ScheduledDose, 0, len(doses))
	for i := len(doses) - 1; i >= 0; i-- {
		if doses[i].Status != "pending" && doses[i].Status != "snoozed" {
			history = append(history, doses[i])
		}
	}
	writeJSON(response, http.StatusOK, history)
	return nil
}

func (server *Server) getAdherence(response http.ResponseWriter, request *http.Request) error {
	doses, err := server.recentDoses(request, 7)
	if err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, adherence(doses))
	return nil
}
