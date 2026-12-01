package main

import (
	"database/sql"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func today() string { return time.Now().UTC().Format("2006-01-02") }

func loggedUser(t *testing.T) *apiClient {
	t.Helper()
	c := newTestAPI(t)
	code, out, _ := c.do("POST", "/api/auth/register", map[string]any{"name": "Ana", "email": "ana@teste.com", "password": "123456"})
	expect(t, code, 201)
	c.token = out["token"].(string)
	return c
}

func medBody(extra map[string]any) map[string]any {
	body := map[string]any{
		"name": "Losartana", "dosage": "50mg", "quantity": 10, "unitsPerDose": 1,
		"times": []string{"08:00"}, "startDate": addDays(today(), -3), "today": today(),
	}
	for k, v := range extra {
		body[k] = v
	}
	return body
}

func createMed(t *testing.T, c *apiClient, extra map[string]any) int {
	t.Helper()
	code, med, _ := c.do("POST", "/api/medications", medBody(extra))
	expect(t, code, 201)
	return int(med["id"].(float64))
}

func mark(t *testing.T, c *apiClient, id int, date, hhmm, status, until string) float64 {
	t.Helper()
	code, out, _ := c.do("POST", "/api/doses", map[string]any{
		"medicationId": id, "date": date, "time": hhmm, "status": status, "snoozedUntil": until, "today": today(),
	})
	expect(t, code, 200)
	return out["medication"].(map[string]any)["quantity"].(float64)
}

func TestDesfazerDevolveSoOQueSaiu(t *testing.T) {
	c := loggedUser(t)
	id := createMed(t, c, map[string]any{"quantity": 1, "unitsPerDose": 2})
	if q := mark(t, c, id, today(), "08:00", "taken", ""); q != 0 {
		t.Fatalf("estoque %v, esperado 0", q)
	}
	mark(t, c, id, today(), "08:00", "taken", "")
	if q := mark(t, c, id, today(), "08:00", "pending", ""); q != 1 {
		t.Fatalf("estoque %v, esperado 1", q)
	}
}

func TestDatasInvalidasEFuturas(t *testing.T) {
	c := loggedUser(t)
	code, _, _ := c.do("POST", "/api/medications", medBody(map[string]any{"startDate": "2026-02-30"}))
	expect(t, code, 400)
	id := createMed(t, c, nil)
	code, _, _ = c.do("POST", "/api/doses", map[string]any{
		"medicationId": id, "date": addDays(today(), 1), "time": "08:00", "status": "taken", "today": today(),
	})
	expect(t, code, 400)
}

func TestAdiarDose(t *testing.T) {
	c := loggedUser(t)
	id := createMed(t, c, nil)
	code, _, _ := c.do("POST", "/api/doses", map[string]any{
		"medicationId": id, "date": today(), "time": "08:00", "status": "snoozed", "today": today(),
	})
	expect(t, code, 400)
	if q := mark(t, c, id, today(), "08:00", "snoozed", "09:30"); q != 10 {
		t.Fatalf("adiar nao mexe no estoque, veio %v", q)
	}
	_, _, doses := c.do("GET", "/api/schedule?today="+today()+"&now=09:00", nil)
	d := doses[0].(map[string]any)
	if d["status"] != "snoozed" || d["snoozedUntil"] != "09:30" || d["overdue"] != false {
		t.Fatalf("dose inesperada: %v", d)
	}
	// no dia seguinte, adiada sem registro vira esquecida
	next := addDays(today(), 1)
	_, _, past := c.do("GET", "/api/schedule?today="+next+"&now=09:00&date="+today(), nil)
	if s := past[0].(map[string]any)["status"]; s != "missed" {
		t.Fatalf("status %v, esperado missed", s)
	}
}

func TestEstoqueMinimo(t *testing.T) {
	c := loggedUser(t)
	_, med, _ := c.do("POST", "/api/medications", medBody(map[string]any{"quantity": 20, "minStock": 25}))
	if med["lowStock"] != true || med["minStock"].(float64) != 25 {
		t.Fatalf("view inesperada: %v", med)
	}
	// atualizar sem o campo mantem o valor
	_, med, _ = c.do("PUT", "/api/medications/"+itoa(int(med["id"].(float64))), medBody(nil))
	if med["minStock"].(float64) != 25 {
		t.Fatalf("estoque minimo perdido: %v", med)
	}
}

func TestMudarHorarioPreservaHistorico(t *testing.T) {
	c := loggedUser(t)
	id := createMed(t, c, nil)
	yesterday := addDays(today(), -1)
	mark(t, c, id, yesterday, "08:00", "taken", "")
	code, _, _ := c.do("PUT", "/api/medications/"+itoa(id), medBody(map[string]any{"times": []string{"21:00"}, "quantity": 9}))
	expect(t, code, 200)

	_, _, history := c.do("GET", "/api/history?today="+today()+"&now=12:00&days=7", nil)
	if len(history) != 3 {
		t.Fatalf("esperava 3 registros antigos, veio %d: %v", len(history), history)
	}
	for _, item := range history {
		if item.(map[string]any)["time"] != "08:00" {
			t.Fatalf("historico reescrito: %v", item)
		}
	}
	// o registro antigo continua podendo ser desfeito
	if q := mark(t, c, id, yesterday, "08:00", "pending", ""); q != 10 {
		t.Fatalf("estoque %v, esperado 10", q)
	}
}

func TestOperacoesSimultaneas(t *testing.T) {
	c := loggedUser(t)
	id := createMed(t, c, map[string]any{"times": []string{"08:00", "09:00", "10:00", "11:00"}})
	var wg sync.WaitGroup
	for _, hhmm := range []string{"08:00", "09:00", "10:00", "11:00"} {
		wg.Add(2)
		go func() {
			defer wg.Done()
			c.do("POST", "/api/doses", map[string]any{"medicationId": id, "date": today(), "time": hhmm, "status": "taken", "today": today()})
		}()
		go func() {
			defer wg.Done()
			c.do("POST", "/api/medications/"+itoa(id)+"/restock", map[string]any{"amount": 5})
		}()
	}
	wg.Wait()
	_, _, meds := c.do("GET", "/api/medications", nil)
	if q := meds[0].(map[string]any)["quantity"].(float64); q != 26 {
		t.Fatalf("estoque %v, esperado 26", q)
	}
}

func TestPressaoSenhaELimiteDeLogin(t *testing.T) {
	c := loggedUser(t)
	code, _, _ := c.do("POST", "/api/metrics", map[string]any{"type": "pressao", "value": 80, "value2": 90})
	expect(t, code, 400)
	code, _, _ = c.do("POST", "/api/auth/register", map[string]any{"name": "Bia", "email": "bia@teste.com", "password": strings.Repeat("a", 80)})
	expect(t, code, 400)
	wrong := map[string]any{"email": "ana@teste.com", "password": "errada"}
	for range maxFailures {
		code, _, _ = c.do("POST", "/api/auth/login", wrong)
		expect(t, code, http.StatusUnauthorized)
	}
	code, _, _ = c.do("POST", "/api/auth/login", wrong)
	expect(t, code, http.StatusTooManyRequests)
}

func TestMigraBancoAntigo(t *testing.T) {
	path := filepath.Join(t.TempDir(), "antigo.sqlite")
	old, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := old.Exec(schema); err != nil { // esquema sem as colunas novas
		t.Fatal(err)
	}
	old.Close()
	for range 2 { // idempotente
		db, err := openDB(path)
		if err != nil {
			t.Fatal(err)
		}
		rows, err := db.Query("SELECT " + medicationCols + " FROM medicamentos")
		if err != nil {
			t.Fatal(err)
		}
		rows.Close()
		db.Close()
	}
}
