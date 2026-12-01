package main

import (
	"log"
	"net/http"
	"os"
)

// Server reune as dependencias compartilhadas pelas rotas.
type Server struct {
	db     *sqlite
	secret []byte
	ocr    *OcrService
	parser *PrescriptionParser
	logins loginLimiter
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "seed" {
		runSeed()
		return
	}

	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		if os.Getenv("APP_ENV") == "production" {
			log.Fatal("Defina JWT_SECRET para rodar em producao.")
		}
		secret = "medicontrol-dev-secret-nao-usar-em-producao"
	}

	db := mustOpenDB()
	defer db.Close()

	s := &Server{db: db, secret: []byte(secret), ocr: &OcrService{}, parser: &PrescriptionParser{}}
	addr := ":" + getenv("PORT", "3001")
	log.Printf("MediControl API rodando na porta %s", addr[1:])
	log.Fatal(http.ListenAndServe(addr, s.routes()))
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "online", "projeto": "MediControl", "banco": "SQLite"})
	})

	mux.HandleFunc("POST /api/auth/register", wrap(s.register))
	mux.HandleFunc("POST /api/auth/login", wrap(s.login))
	mux.HandleFunc("GET /api/auth/me", wrap(s.auth(s.me)))

	mux.HandleFunc("GET /api/medications", wrap(s.auth(s.listMedications)))
	mux.HandleFunc("POST /api/medications", wrap(s.auth(s.createMedication)))
	mux.HandleFunc("PUT /api/medications/{id}", wrap(s.auth(s.updateMedication)))
	mux.HandleFunc("DELETE /api/medications/{id}", wrap(s.auth(s.deleteMedication)))
	mux.HandleFunc("POST /api/medications/{id}/restock", wrap(s.auth(s.restockMedication)))

	mux.HandleFunc("GET /api/metrics", wrap(s.auth(s.listMetrics)))
	mux.HandleFunc("POST /api/metrics", wrap(s.auth(s.createMetric)))
	mux.HandleFunc("DELETE /api/metrics/{id}", wrap(s.auth(s.deleteMetric)))

	mux.HandleFunc("GET /api/schedule", wrap(s.auth(s.getSchedule)))
	mux.HandleFunc("POST /api/doses", wrap(s.auth(s.markDose)))
	mux.HandleFunc("GET /api/history", wrap(s.auth(s.getHistory)))
	mux.HandleFunc("GET /api/reports/adherence", wrap(s.auth(s.getAdherence)))

	mux.HandleFunc("POST /api/prescriptions/scan", wrap(s.auth(s.scanPrescription)))

	mux.HandleFunc("/api/", wrap(func(http.ResponseWriter, *http.Request) error {
		return httpErr(http.StatusNotFound, "Rota nao encontrada.")
	}))

	return cors(mux)
}
