package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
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
	Status       string  `json:"status"` // pending | taken | skipped | missed
	Overdue      bool    `json:"overdue"`
	TakenAt      *string `json:"takenAt"`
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

func clockFrom(r *http.Request) (Clock, error) {
	today, err := requireDate(r.URL.Query().Get("today"), "today")
	if err != nil {
		return Clock{}, err
	}
	now := r.URL.Query().Get("now")
	if !timeRE.MatchString(now) {
		return Clock{}, httpErr(http.StatusBadRequest, `Parametro "now" deve ser HH:MM.`)
	}
	return Clock{Today: today, Now: now}, nil
}

func daysParam(r *http.Request, fallback int) (int, error) {
	days := fallback
	if raw := r.URL.Query().Get("days"); raw != "" {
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
func (s *Server) scheduleRange(ctx context.Context, userID int64, from, to string, clock Clock) ([]ScheduledDose, error) {
	medRows, err := s.db.QueryContext(ctx,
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

	type log struct {
		status  string
		takenAt sql.NullString
	}
	logRows, err := s.db.QueryContext(ctx,
		"SELECT medicationId, date, time, status, takenAt FROM doses WHERE userId = ? AND date BETWEEN ? AND ?",
		userID, from, to)
	if err != nil {
		return nil, err
	}
	defer logRows.Close()
	logs := map[string]log{}
	for logRows.Next() {
		var medID int64
		var date, hhmm string
		var l log
		if err := logRows.Scan(&medID, &date, &hhmm, &l.status, &l.takenAt); err != nil {
			return nil, err
		}
		logs[fmt.Sprintf("%d|%s|%s", medID, date, hhmm)] = l
	}
	if err := logRows.Err(); err != nil {
		return nil, err
	}

	doses := make([]ScheduledDose, 0)
	for _, date := range eachDay(from, to) {
		for _, med := range meds {
			if !med.IsActiveOn(date) {
				continue
			}
			for _, hhmm := range med.Times {
				d := ScheduledDose{
					MedicationID: med.ID, Name: med.Name, Dosage: med.Dosage, Type: med.Type,
					Date: date, Time: hhmm, Period: periodOf(hhmm),
				}
				if l, ok := logs[fmt.Sprintf("%d|%s|%s", med.ID, date, hhmm)]; ok {
					d.Status = l.status
					if l.takenAt.Valid {
						d.TakenAt = &l.takenAt.String
					}
				} else if date < clock.Today {
					d.Status = "missed"
				} else {
					d.Status = "pending"
				}
				d.Overdue = d.Status == "pending" && date == clock.Today && hhmm < clock.Now
				doses = append(doses, d)
			}
		}
	}
	sort.SliceStable(doses, func(i, j int) bool {
		return doses[i].Date+doses[i].Time < doses[j].Date+doses[j].Time
	})
	return doses, nil
}

// getSchedule: agenda de um dia.
func (s *Server) getSchedule(w http.ResponseWriter, r *http.Request) error {
	clock, err := clockFrom(r)
	if err != nil {
		return err
	}
	date := clock.Today
	if raw := r.URL.Query().Get("date"); raw != "" {
		if date, err = requireDate(raw, "date"); err != nil {
			return err
		}
	}
	doses, err := s.scheduleRange(r.Context(), userID(r), date, date, clock)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, doses)
	return nil
}

// markDose marca a dose como tomada / pulada ou volta para pendente; o estoque acompanha.
func (s *Server) markDose(w http.ResponseWriter, r *http.Request) error {
	var body struct {
		MedicationID *float64 `json:"medicationId"`
		Date         string   `json:"date"`
		Time         string   `json:"time"`
		Status       string   `json:"status"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		return err
	}
	date, err := requireDate(body.Date, "date")
	if err != nil {
		return err
	}
	status := body.Status
	if status != "taken" && status != "skipped" && status != "pending" {
		return httpErr(http.StatusBadRequest, "Status deve ser taken, skipped ou pending.")
	}
	if body.MedicationID == nil {
		return httpErr(http.StatusNotFound, "Medicamento nao encontrado.")
	}

	ctx, uid := r.Context(), userID(r)
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	med, err := s.findMedication(ctx, tx, uid, int64(*body.MedicationID))
	if err != nil {
		return err
	}
	if !contains(med.Times, body.Time) || !med.IsActiveOn(date) {
		return httpErr(http.StatusBadRequest, "Essa dose nao existe na agenda desse dia.")
	}

	var existingID int64
	var existingStatus string
	err = tx.QueryRowContext(ctx, "SELECT id, status FROM doses WHERE medicationId = ? AND date = ? AND time = ?",
		med.ID, date, body.Time).Scan(&existingID, &existingStatus)
	exists := err == nil
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	wasTaken := exists && existingStatus == "taken"
	willBeTaken := status == "taken"

	var takenAt *string
	if willBeTaken {
		now := toISO(time.Now())
		takenAt = &now
	}
	switch {
	case status == "pending":
		if exists {
			_, err = tx.ExecContext(ctx, "DELETE FROM doses WHERE id = ?", existingID)
		}
	case exists:
		_, err = tx.ExecContext(ctx, "UPDATE doses SET status = ?, takenAt = ? WHERE id = ?", status, takenAt, existingID)
	default:
		_, err = tx.ExecContext(ctx,
			"INSERT INTO doses (userId, medicationId, date, time, status, takenAt) VALUES (?, ?, ?, ?, ?, ?)",
			uid, med.ID, date, body.Time, status, takenAt)
	}
	if err != nil {
		return err
	}

	// o estoque acompanha as doses tomadas
	switch {
	case willBeTaken && !wasTaken:
		med.Quantity = max(0, med.Quantity-med.UnitsPerDose)
	case !willBeTaken && wasTaken:
		med.Quantity += med.UnitsPerDose
	}
	if _, err := tx.ExecContext(ctx, "UPDATE medicamentos SET quantity = ? WHERE id = ?", med.Quantity, med.ID); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, map[string]any{"medication": med.View()})
	return nil
}

// rangeFromQuery le today/now/days e devolve as doses dos ultimos N dias.
func (s *Server) recentDoses(r *http.Request, defaultDays int) ([]ScheduledDose, error) {
	clock, err := clockFrom(r)
	if err != nil {
		return nil, err
	}
	days, err := daysParam(r, defaultDays)
	if err != nil {
		return nil, err
	}
	return s.scheduleRange(r.Context(), userID(r), addDays(clock.Today, -(days-1)), clock.Today, clock)
}

// getHistory: ultimos N dias, sem doses pendentes, da mais recente para a mais antiga.
func (s *Server) getHistory(w http.ResponseWriter, r *http.Request) error {
	doses, err := s.recentDoses(r, 14)
	if err != nil {
		return err
	}
	history := make([]ScheduledDose, 0, len(doses))
	for i := len(doses) - 1; i >= 0; i-- {
		if doses[i].Status != "pending" {
			history = append(history, doses[i])
		}
	}
	writeJSON(w, http.StatusOK, history)
	return nil
}

func (s *Server) getAdherence(w http.ResponseWriter, r *http.Request) error {
	doses, err := s.recentDoses(r, 7)
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, adherence(doses))
	return nil
}
