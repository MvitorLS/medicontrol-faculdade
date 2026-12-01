package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"
)

type apiClient struct {
	t     *testing.T
	h     http.Handler
	token string
}

func (c *apiClient) do(method, path string, body any) (int, map[string]any, []any) {
	c.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	rec := httptest.NewRecorder()
	c.h.ServeHTTP(rec, req)

	var obj map[string]any
	var arr []any
	raw := rec.Body.Bytes()
	if json.Unmarshal(raw, &obj) != nil {
		_ = json.Unmarshal(raw, &arr)
	}
	return rec.Code, obj, arr
}

func newTestAPI(t *testing.T) *apiClient {
	db, err := openDB(filepath.Join(t.TempDir(), "test.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	server := &Server{db: db, secret: []byte("teste"), ocr: &OcrService{}, parser: &PrescriptionParser{}}
	return &apiClient{t: t, h: server.routes()}
}

func expect(t *testing.T, got, want int) {
	t.Helper()
	if got != want {
		t.Fatalf("status %d, esperado %d", got, want)
	}
}

// Fluxo completo: cadastro -> medicamento -> agenda -> dose tomada (baixa estoque) -> adesao.
func TestFluxoCompleto(t *testing.T) {
	c := newTestAPI(t)

	code, _, _ := c.do("GET", "/api/medications", nil)
	expect(t, code, 401)

	code, out, _ := c.do("POST", "/api/auth/register", map[string]any{"name": "Ana", "email": "ANA@teste.com", "password": "123456"})
	expect(t, code, 201)
	c.token = out["token"].(string)

	code, _, _ = c.do("POST", "/api/auth/register", map[string]any{"name": "Ana", "email": "ana@teste.com", "password": "123456"})
	expect(t, code, 409)
	code, _, _ = c.do("POST", "/api/auth/login", map[string]any{"email": "ana@teste.com", "password": "errada"})
	expect(t, code, 401)

	today := time.Now().Format("2006-01-02")
	code, med, _ := c.do("POST", "/api/medications", map[string]any{
		"name": "Losartana", "type": "comprimido", "dosage": "50mg", "quantity": 10, "unitsPerDose": 1,
		"times": []string{"20:00", "08:00", "08:00"}, "startDate": today,
	})
	expect(t, code, 201)
	id := int(med["id"].(float64))
	if med["timesPerDay"].(float64) != 2 || med["daysLeft"].(float64) != 5 {
		t.Fatalf("view inesperada: %v", med)
	}

	code, _, _ = c.do("POST", "/api/medications", map[string]any{"name": "X", "times": []string{"25:00"}, "startDate": today})
	expect(t, code, 400)

	clock := "?today=" + today + "&now=12:00"
	code, _, doses := c.do("GET", "/api/schedule"+clock, nil)
	expect(t, code, 200)
	if len(doses) != 2 {
		t.Fatalf("esperava 2 doses hoje, veio %d", len(doses))
	}
	first := doses[0].(map[string]any)
	if first["time"] != "08:00" || first["overdue"] != true || first["period"] != "manha" {
		t.Fatalf("dose inesperada: %v", first)
	}

	body := map[string]any{"medicationId": id, "date": today, "time": "08:00", "status": "taken"}
	code, out, _ = c.do("POST", "/api/doses", body)
	expect(t, code, 200)
	if q := out["medication"].(map[string]any)["quantity"].(float64); q != 9 {
		t.Fatalf("estoque deveria baixar para 9, veio %v", q)
	}
	// marcar de novo nao baixa duas vezes; desfazer devolve
	c.do("POST", "/api/doses", body)
	body["status"] = "pending"
	_, out, _ = c.do("POST", "/api/doses", body)
	if q := out["medication"].(map[string]any)["quantity"].(float64); q != 10 {
		t.Fatalf("estoque deveria voltar a 10, veio %v", q)
	}
	body["status"] = "taken"
	c.do("POST", "/api/doses", body)

	_, rep, _ := c.do("GET", "/api/reports/adherence"+clock+"&days=7", nil)
	if rep["taken"].(float64) != 1 || rep["rate"].(float64) != 100 {
		t.Fatalf("relatorio inesperado: %v", rep)
	}

	code, _, _ = c.do("POST", "/api/medications/"+itoa(id)+"/restock", map[string]any{"amount": 5})
	expect(t, code, 200)
	code, _, _ = c.do("DELETE", "/api/medications/"+itoa(id), nil)
	expect(t, code, 204)
	code, _, _ = c.do("PUT", "/api/medications/"+itoa(id), map[string]any{})
	expect(t, code, 404)
}

func TestMetricas(t *testing.T) {
	c := newTestAPI(t)
	_, out, _ := c.do("POST", "/api/auth/register", map[string]any{"name": "Ana", "email": "ana@teste.com", "password": "123456"})
	c.token = out["token"].(string)

	code, _, _ := c.do("POST", "/api/metrics", map[string]any{"type": "pressao", "value": 120})
	expect(t, code, 400) // falta a diastolica
	code, _, _ = c.do("POST", "/api/metrics", map[string]any{"type": "glicemia", "value": 1200})
	expect(t, code, 400)
	code, _, _ = c.do("POST", "/api/metrics", map[string]any{"type": "pressao", "value": 120, "value2": 80, "measuredAt": "2026-11-10T08:00:00.000Z"})
	expect(t, code, 201)
	code, _, _ = c.do("POST", "/api/metrics", map[string]any{"type": "peso", "value": 70.5, "measuredAt": "2026-11-11T08:00:00.000Z"})
	expect(t, code, 201)

	_, _, list := c.do("GET", "/api/metrics?type=pressao", nil)
	if len(list) != 1 || list[0].(map[string]any)["value2"].(float64) != 80 {
		t.Fatalf("lista inesperada: %v", list)
	}
	_, _, all := c.do("GET", "/api/metrics", nil)
	if len(all) != 2 || all[0].(map[string]any)["type"] != "peso" {
		t.Fatalf("ordem deveria ser da mais recente para a mais antiga: %v", all)
	}
}

func TestSeed(t *testing.T) {
	db, err := openDB(filepath.Join(t.TempDir(), "seed.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err := seedDemo(db); err != nil {
		t.Fatal(err)
	}
	if err := seedDemo(db); err != nil { // idempotente
		t.Fatal(err)
	}
	var n int
	db.QueryRow("SELECT COUNT(*) FROM medicamentos").Scan(&n)
	if n != 5 {
		t.Fatalf("esperava 5 medicamentos apos reseed, veio %d", n)
	}
}

func itoa(n int) string { b, _ := json.Marshal(n); return string(b) }
