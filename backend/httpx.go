package main

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// HTTPError e um erro de negocio com codigo HTTP; o wrap() converte em JSON { error }.
type HTTPError struct {
	Status int
	Msg    string
}

func (e *HTTPError) Error() string { return e.Msg }

func httpErr(status int, msg string) error { return &HTTPError{Status: status, Msg: msg} }

type handler func(w http.ResponseWriter, r *http.Request) error

// wrap transforma um handler que retorna erro em um http.HandlerFunc.
func wrap(h handler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		err := h(w, r)
		if err == nil {
			return
		}
		var he *HTTPError
		if errors.As(err, &he) {
			writeJSON(w, he.Status, map[string]string{"error": he.Msg})
			return
		}
		log.Printf("erro interno: %v", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Erro interno do servidor."})
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// decodeJSON le o corpo (maximo 1 MB). Corpo vazio deixa os campos zerados.
func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	err := json.NewDecoder(r.Body).Decode(dst)
	if err == nil || errors.Is(err, io.EOF) {
		return nil
	}
	var tooBig *http.MaxBytesError
	if errors.As(err, &tooBig) {
		return httpErr(http.StatusRequestEntityTooLarge, "Corpo da requisicao muito grande.")
	}
	return httpErr(http.StatusBadRequest, "JSON invalido.")
}

// cors: front e API usam a mesma origem (proxy do Vite ou nginx), entao fica desligado.
// Defina CORS_ORIGIN apenas se separar os dois.
func cors(next http.Handler) http.Handler {
	origin := os.Getenv("CORS_ORIGIN")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		if origin != "" {
			h.Set("Access-Control-Allow-Origin", origin)
			h.Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		}
		h.Set("X-Content-Type-Options", "nosniff")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// pathID le o {id} da URL; id invalido vira 404 como em qualquer recurso inexistente.
func pathID(r *http.Request, notFound string) (int64, error) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return 0, httpErr(http.StatusNotFound, notFound)
	}
	return id, nil
}

var (
	dateRE = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
	timeRE = regexp.MustCompile(`^([01]\d|2[0-3]):[0-5]\d$`)
)

func requireDate(value, field string) (string, error) {
	if !dateRE.MatchString(value) {
		return "", httpErr(http.StatusBadRequest, `Campo "`+field+`" deve estar no formato AAAA-MM-DD.`)
	}
	if _, err := time.Parse("2006-01-02", value); err != nil {
		return "", httpErr(http.StatusBadRequest, `Campo "`+field+`" deve estar no formato AAAA-MM-DD.`)
	}
	return value, nil
}

// clientToday devolve o "hoje" no fuso do cliente. So e aceito se estiver a no maximo
// um dia da data UTC do servidor, o que cobre qualquer fuso horario.
func clientToday(value string) (string, error) {
	serverToday := time.Now().UTC().Format("2006-01-02")
	if value == "" {
		return serverToday, nil
	}
	today, err := requireDate(value, "today")
	if err != nil {
		return "", err
	}
	if today < addDays(serverToday, -1) || today > addDays(serverToday, 1) {
		return "", httpErr(http.StatusBadRequest, "A data de hoje enviada nao confere com a do servidor.")
	}
	return today, nil
}

// truncate corta em n caracteres (nao bytes), para nao quebrar acentos.
func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) > n {
		return string(r[:n])
	}
	return s
}

func trimmed(s string, n int) string { return truncate(strings.TrimSpace(s), n) }

// nullIfEmpty devolve nil para string vazia (vira NULL no banco / null no JSON).
func nullIfEmpty(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
