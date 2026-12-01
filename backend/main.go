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

	server := &Server{db: db, secret: []byte(secret), ocr: &OcrService{}, parser: &PrescriptionParser{}}
	addr := ":" + getenv("PORT", "3001")
	log.Printf("MediControl API rodando na porta %s", addr[1:])
	log.Fatal(http.ListenAndServe(addr, server.routes()))
}

func (server *Server) routes() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", func(response http.ResponseWriter, _ *http.Request) {
		writeJSON(response, http.StatusOK, map[string]string{"status": "online", "projeto": "MediControl", "banco": "SQLite"})
	})

	mux.HandleFunc("POST /api/auth/register", wrap(server.register))
	mux.HandleFunc("POST /api/auth/login", wrap(server.login))
	mux.HandleFunc("GET /api/auth/me", wrap(server.auth(server.me)))

	mux.HandleFunc("GET /api/medications", wrap(server.auth(server.listMedications)))
	mux.HandleFunc("POST /api/medications", wrap(server.auth(server.createMedication)))
	mux.HandleFunc("PUT /api/medications/{id}", wrap(server.auth(server.updateMedication)))
	mux.HandleFunc("DELETE /api/medications/{id}", wrap(server.auth(server.deleteMedication)))
	mux.HandleFunc("POST /api/medications/{id}/restock", wrap(server.auth(server.restockMedication)))

	mux.HandleFunc("GET /api/metrics", wrap(server.auth(server.listMetrics)))
	mux.HandleFunc("POST /api/metrics", wrap(server.auth(server.createMetric)))
	mux.HandleFunc("DELETE /api/metrics/{id}", wrap(server.auth(server.deleteMetric)))

	mux.HandleFunc("GET /api/schedule", wrap(server.auth(server.getSchedule)))
	mux.HandleFunc("POST /api/doses", wrap(server.auth(server.markDose)))
	mux.HandleFunc("GET /api/history", wrap(server.auth(server.getHistory)))
	mux.HandleFunc("GET /api/reports/adherence", wrap(server.auth(server.getAdherence)))

	mux.HandleFunc("POST /api/prescriptions/scan", wrap(server.auth(server.scanPrescription)))

	mux.HandleFunc("/api/", wrap(func(http.ResponseWriter, *http.Request) error {
		return httpErr(http.StatusNotFound, "Rota nao encontrada.")
	}))

	return cors(mux)
}
