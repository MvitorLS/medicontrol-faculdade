package main

import (
	"database/sql"
	"fmt"
	"math"
	"net/http"
	"strconv"
	"time"
)

type Metric struct {
	ID         int64    `json:"id"`
	Type       string   `json:"type"`
	Value      float64  `json:"value"`
	Value2     *float64 `json:"value2"`
	MeasuredAt string   `json:"measuredAt"`
	Note       *string  `json:"note"`
}

// Limites de sanidade (evita digitar 1200 no lugar de 120).
var metricRanges = map[string]struct {
	min, max float64
	label    string
}{
	"pressao":    {50, 260, "Pressao sistolica"},
	"glicemia":   {20, 600, "Glicemia"},
	"frequencia": {20, 240, "Frequencia cardiaca"},
	"peso":       {2, 500, "Peso"},
}

func parseMoment(s string) (time.Time, bool) {
	for _, layout := range []string{time.RFC3339Nano, "2006-01-02T15:04:05", "2006-01-02T15:04", "2006-01-02"} {
		if t, err := time.Parse(layout, s); err == nil {
			return t, true
		}
	}
	return time.Time{}, false
}

func (server *Server) listMetrics(response http.ResponseWriter, request *http.Request) error {
	q := "SELECT id, type, value, value2, measuredAt, note FROM metricas WHERE userId = ?"
	args := []any{userID(request)}
	if t := request.URL.Query().Get("type"); t != "" {
		if !contains(metricTypes, t) {
			return httpErr(http.StatusBadRequest, "Tipo de metrica invalido.")
		}
		q += " AND type = ?"
		args = append(args, t)
	}
	limit := 100
	if n, err := strconv.Atoi(request.URL.Query().Get("limit")); err == nil && n > 0 {
		limit = min(n, 500)
	}
	rows, err := server.db.QueryContext(request.Context(), q+" ORDER BY measuredAt DESC LIMIT ?", append(args, limit)...)
	if err != nil {
		return err
	}
	defer rows.Close()

	list := make([]Metric, 0)
	for rows.Next() {
		var m Metric
		var v2 sql.NullFloat64
		var note sql.NullString
		if err := rows.Scan(&m.ID, &m.Type, &m.Value, &v2, &m.MeasuredAt, &note); err != nil {
			return err
		}
		if v2.Valid {
			m.Value2 = &v2.Float64
		}
		if note.Valid {
			m.Note = &note.String
		}
		list = append(list, m)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, list)
	return nil
}

func (server *Server) createMetric(response http.ResponseWriter, request *http.Request) error {
	var body struct {
		Type       string   `json:"type"`
		Value      *float64 `json:"value"`
		Value2     *float64 `json:"value2"`
		MeasuredAt string   `json:"measuredAt"`
		Note       string   `json:"note"`
	}
	if err := decodeJSON(response, request, &body); err != nil {
		return err
	}
	if !contains(metricTypes, body.Type) {
		return httpErr(http.StatusBadRequest, "Tipo de metrica invalido.")
	}

	rng := metricRanges[body.Type]
	if body.Value == nil || math.IsNaN(*body.Value) || *body.Value < rng.min || *body.Value > rng.max {
		return httpErr(http.StatusBadRequest, fmt.Sprintf("%s deve estar entre %g e %g.", rng.label, rng.min, rng.max))
	}

	m := Metric{Type: body.Type, Value: *body.Value, Note: nullIfEmpty(trimmed(body.Note, 200))}
	if body.Type == "pressao" {
		if body.Value2 == nil || *body.Value2 < 30 || *body.Value2 > 160 {
			return httpErr(http.StatusBadRequest, "Pressao diastolica deve estar entre 30 e 160.")
		}
		if *body.Value2 >= *body.Value {
			return httpErr(http.StatusBadRequest, "A sistolica deve ser maior que a diastolica.")
		}
		m.Value2 = body.Value2
	}

	at := time.Now()
	if body.MeasuredAt != "" {
		t, ok := parseMoment(body.MeasuredAt)
		if !ok {
			return httpErr(http.StatusBadRequest, "Data da medicao invalida.")
		}
		at = t
	}
	m.MeasuredAt = toISO(at)

	res, err := server.db.ExecContext(request.Context(),
		"INSERT INTO metricas (userId, type, value, value2, measuredAt, note) VALUES (?, ?, ?, ?, ?, ?)",
		userID(request), m.Type, m.Value, m.Value2, m.MeasuredAt, m.Note)
	if err != nil {
		return err
	}
	m.ID, _ = res.LastInsertId()
	writeJSON(response, http.StatusCreated, m)
	return nil
}

func (server *Server) deleteMetric(response http.ResponseWriter, request *http.Request) error {
	id, err := pathID(request, "Medicao nao encontrada.")
	if err != nil {
		return err
	}
	res, err := server.db.ExecContext(request.Context(), "DELETE FROM metricas WHERE id = ? AND userId = ?", id, userID(request))
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return httpErr(http.StatusNotFound, "Medicao nao encontrada.")
	}
	response.WriteHeader(http.StatusNoContent)
	return nil
}
