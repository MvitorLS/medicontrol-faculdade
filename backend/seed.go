package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"math"
	"time"

	"golang.org/x/crypto/bcrypt"
)

func runSeed() {
	db := mustOpenDB()
	defer db.Close()
	if err := seedDemo(db); err != nil {
		log.Fatal(err)
	}
	log.Println("Usuario de demonstracao criado: demo@medicontrol.com / demo1234")
}

func localISO(date, hhmm string) string {
	t, _ := time.ParseInLocation("2006-01-02T15:04", date+"T"+hhmm, time.Local)
	return toISO(t)
}

// seedDemo cria um usuario de demonstracao com medicamentos, historico e metricas.
func seedDemo(db *sql.DB) error {
	const email = "demo@medicontrol.com"
	if _, err := db.Exec("DELETE FROM usuarios WHERE email = ?", email); err != nil {
		return err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte("demo1234"), 10)
	if err != nil {
		return err
	}
	res, err := db.Exec("INSERT INTO usuarios (name, email, passwordHash) VALUES (?, ?, ?)", "Matheus Demo", email, string(hash))
	if err != nil {
		return err
	}
	uid, _ := res.LastInsertId()

	today := time.Now().Format("2006-01-02")
	str := func(s string) *string { return &s }
	meds := []*Medication{
		{Name: "Losartana", Type: "comprimido", Dosage: "50mg", Quantity: 24, UnitsPerDose: 1, Times: []string{"08:00"}, StartDate: addDays(today, -60), Notes: str("Tomar com agua, de preferencia pela manha.")},
		{Name: "Metformina", Type: "comprimido", Dosage: "850mg", Quantity: 5, UnitsPerDose: 1, Times: []string{"08:00", "20:00"}, StartDate: addDays(today, -60), Notes: str("Tomar apos as refeicoes.")},
		{Name: "Omeprazol", Type: "capsula", Dosage: "20mg", Quantity: 18, UnitsPerDose: 1, Times: []string{"07:00"}, StartDate: addDays(today, -30), Notes: str("Em jejum.")},
		{Name: "Vitamina D", Type: "gotas", Dosage: "2000UI", Quantity: 40, UnitsPerDose: 2, Times: []string{"12:00"}, StartDate: addDays(today, -20)},
		{Name: "Amoxicilina", Type: "capsula", Dosage: "500mg", Quantity: 12, UnitsPerDose: 1, Times: []string{"06:00", "14:00", "22:00"}, StartDate: addDays(today, -3), EndDate: str(addDays(today, 4)), Notes: str("Tratamento de 7 dias.")},
	}
	for _, m := range meds {
		times, _ := json.Marshal(m.Times)
		r, err := db.Exec(`INSERT INTO medicamentos (userId, name, type, dosage, quantity, unitsPerDose, times, startDate, endDate, notes, active)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
			uid, m.Name, m.Type, m.Dosage, m.Quantity, m.UnitsPerDose, string(times), m.StartDate, m.EndDate, m.Notes)
		if err != nil {
			return err
		}
		m.ID, _ = r.LastInsertId()
	}

	// historico dos ultimos 7 dias: quase tudo tomado, algumas puladas/esquecidas
	n := 0
	for back := 7; back >= 1; back-- {
		date := addDays(today, -back)
		for _, m := range meds {
			if m.StartDate > date {
				continue
			}
			for _, hhmm := range m.Times {
				n++
				if n%9 == 0 {
					continue // esquecida
				}
				status, takenAt := "taken", any(localISO(date, hhmm))
				if n%13 == 0 {
					status, takenAt = "skipped", nil
				}
				if _, err := db.Exec("INSERT INTO doses (userId, medicationId, date, time, status, takenAt) VALUES (?, ?, ?, ?, ?, ?)",
					uid, m.ID, date, hhmm, status, takenAt); err != nil {
					return err
				}
			}
		}
	}

	// metricas dos ultimos 14 dias
	for back := 13; back >= 0; back-- {
		at := localISO(addDays(today, -back), "07:30")
		wobble := func(k, amp float64) float64 { return math.Round(math.Sin(float64(back)*k) * amp) }
		peso := math.Round((78.4-float64(13-back)*0.08)*10) / 10
		rows := []struct {
			typ  string
			v1   float64
			v2   any
			note any
		}{
			{"pressao", 124 + wobble(1.3, 8), 82 + wobble(0.9, 5), nil},
			{"glicemia", 98 + wobble(1.1, 14), nil, "Em jejum"},
			{"frequencia", 74 + wobble(1.7, 6), nil, nil},
			{"peso", peso, nil, nil},
		}
		for _, r := range rows {
			if _, err := db.Exec("INSERT INTO metricas (userId, type, value, value2, measuredAt, note) VALUES (?, ?, ?, ?, ?, ?)",
				uid, r.typ, r.v1, r.v2, at, r.note); err != nil {
				return err
			}
		}
	}
	return nil
}
