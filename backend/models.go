package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"time"
)

var (
	medicationTypes = []string{"comprimido", "capsula", "gotas", "xarope", "injecao", "pomada", "outro"}
	metricTypes     = []string{"pressao", "glicemia", "frequencia", "peso"}
)

const isoMillis = "2006-01-02T15:04:05.000Z"

// nowISO / toISO gravam datas em UTC no mesmo formato do JavaScript (toISOString).
func toISO(t time.Time) string { return t.UTC().Format(isoMillis) }

type User struct {
	ID           int64  `json:"id"`
	Name         string `json:"name"`
	Email        string `json:"email"`
	PasswordHash string `json:"-"`
}

type Medication struct {
	ID            int64
	UserID        int64
	Name          string
	Type          string
	Dosage        string
	Quantity      int
	UnitsPerDose  int
	Times         []string // horarios "HH:MM"
	StartDate     string   // AAAA-MM-DD
	EndDate       *string
	Notes         *string
	Active        bool
	MinStock      int     // alerta quando quantity <= minStock (0 = regra dos dias restantes)
	ScheduleSince *string // os horarios atuais valem a partir desta data
}

// HasSlot diz se ha dose prevista nesse dia e horario pelos horarios atuais.
func (medication *Medication) HasSlot(date, hhmm string) bool {
	return medication.IsActiveOn(date) && (medication.ScheduleSince == nil || date >= *medication.ScheduleSince) && contains(medication.Times, hhmm)
}

// IsActiveOn diz se o medicamento esta em uso na data informada.
func (medication *Medication) IsActiveOn(date string) bool {
	return medication.Active && medication.StartDate <= date && (medication.EndDate == nil || date <= *medication.EndDate)
}

const medicationCols = "id, userId, name, type, dosage, quantity, unitsPerDose, times, startDate, endDate, notes, active, minStock, scheduleSince"

type rowScanner interface{ Scan(dest ...any) error }

func scanMedication(row rowScanner) (*Medication, error) {
	var medication Medication
	var times string
	var end, notes, since sql.NullString
	err := row.Scan(&medication.ID, &medication.UserID, &medication.Name, &medication.Type, &medication.Dosage, &medication.Quantity, &medication.UnitsPerDose,
		&times, &medication.StartDate, &end, &notes, &medication.Active, &medication.MinStock, &since)
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal([]byte(times), &medication.Times); err != nil {
		return nil, err
	}
	if end.Valid {
		medication.EndDate = &end.String
	}
	if notes.Valid {
		medication.Notes = &notes.String
	}
	if since.Valid {
		medication.ScheduleSince = &since.String
	}
	return &medication, nil
}

// findMedication busca um medicamento garantindo que pertence ao usuario.
func (server *Server) findMedication(ctx context.Context, q interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}, userID, id int64) (*Medication, error) {
	medication, err := scanMedication(q.QueryRowContext(ctx,
		"SELECT "+medicationCols+" FROM medicamentos WHERE id = ? AND userId = ?", id, userID))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, httpErr(http.StatusNotFound, "Medicamento nao encontrado.")
	}
	return medication, err
}

func contains(list []string, v string) bool { return slices.Contains(list, v) }
