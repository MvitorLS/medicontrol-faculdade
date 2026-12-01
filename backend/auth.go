package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

var emailRE = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

type ctxKey struct{}

func (s *Server) signToken(userID int64) (string, error) {
	claims := jwt.RegisteredClaims{
		Subject:   strconv.FormatInt(userID, 10),
		IssuedAt:  jwt.NewNumericDate(time.Now()),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(7 * 24 * time.Hour)),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(s.secret)
}

// auth exige o header "Authorization: Bearer <token>" e guarda o id do usuario no contexto.
func (s *Server) auth(next handler) handler {
	return func(w http.ResponseWriter, r *http.Request) error {
		header := r.Header.Get("Authorization")
		if !strings.HasPrefix(header, "Bearer ") || len(header) <= 7 {
			return httpErr(http.StatusUnauthorized, "Token nao informado.")
		}
		claims := &jwt.RegisteredClaims{}
		_, err := jwt.ParseWithClaims(header[7:], claims,
			func(*jwt.Token) (any, error) { return s.secret, nil },
			jwt.WithValidMethods([]string{"HS256"}))
		if err != nil {
			return httpErr(http.StatusUnauthorized, "Sessao expirada. Entre novamente.")
		}
		id, err := strconv.ParseInt(claims.Subject, 10, 64)
		if err != nil {
			return httpErr(http.StatusUnauthorized, "Sessao expirada. Entre novamente.")
		}
		return next(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, id)))
	}
}

func userID(r *http.Request) int64 {
	id, _ := r.Context().Value(ctxKey{}).(int64)
	return id
}

type credentials struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (s *Server) authResponse(w http.ResponseWriter, status int, u User) error {
	token, err := s.signToken(u.ID)
	if err != nil {
		return err
	}
	writeJSON(w, status, map[string]any{"token": token, "user": u})
	return nil
}

func (s *Server) register(w http.ResponseWriter, r *http.Request) error {
	var in credentials
	if err := decodeJSON(w, r, &in); err != nil {
		return err
	}
	name := strings.TrimSpace(in.Name)
	email := strings.ToLower(strings.TrimSpace(in.Email))

	if len([]rune(name)) < 2 {
		return httpErr(http.StatusBadRequest, "Informe seu nome.")
	}
	if !emailRE.MatchString(email) {
		return httpErr(http.StatusBadRequest, "E-mail invalido.")
	}
	if len(in.Password) < 6 {
		return httpErr(http.StatusBadRequest, "A senha precisa ter ao menos 6 caracteres.")
	}

	if len(in.Password) > 72 {
		return httpErr(http.StatusBadRequest, "A senha pode ter no maximo 72 bytes.")
	}

	var exists int
	err := s.db.QueryRowContext(r.Context(), "SELECT 1 FROM usuarios WHERE email = ?", email).Scan(&exists)
	if err == nil {
		return httpErr(http.StatusConflict, "Ja existe uma conta com esse e-mail.")
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), 10)
	if err != nil {
		return err
	}
	res, err := s.db.ExecContext(r.Context(),
		"INSERT INTO usuarios (name, email, passwordHash) VALUES (?, ?, ?)", name, email, string(hash))
	if err != nil {
		// dois cadastros simultaneos: a restricao UNIQUE do banco barra o segundo
		if strings.Contains(err.Error(), "UNIQUE constraint failed") {
			return httpErr(http.StatusConflict, "Ja existe uma conta com esse e-mail.")
		}
		return err
	}
	id, _ := res.LastInsertId()
	return s.authResponse(w, http.StatusCreated, User{ID: id, Name: name, Email: email})
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) error {
	var in credentials
	if err := decodeJSON(w, r, &in); err != nil {
		return err
	}
	email := strings.ToLower(strings.TrimSpace(in.Email))

	key := clientIP(r) + "|" + email
	if !s.logins.attempt(key) {
		return httpErr(http.StatusTooManyRequests, "Muitas tentativas. Aguarde 15 minutos e tente novamente.")
	}

	var u User
	err := s.db.QueryRowContext(r.Context(),
		"SELECT id, name, email, passwordHash FROM usuarios WHERE email = ?", email).
		Scan(&u.ID, &u.Name, &u.Email, &u.PasswordHash)
	if errors.Is(err, sql.ErrNoRows) ||
		(err == nil && bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(in.Password)) != nil) {
		return httpErr(http.StatusUnauthorized, "E-mail ou senha incorretos.")
	}
	if err != nil {
		return err
	}
	s.logins.success(key)
	return s.authResponse(w, http.StatusOK, u)
}

func (s *Server) me(w http.ResponseWriter, r *http.Request) error {
	var u User
	err := s.db.QueryRowContext(r.Context(),
		"SELECT id, name, email FROM usuarios WHERE id = ?", userID(r)).Scan(&u.ID, &u.Name, &u.Email)
	if errors.Is(err, sql.ErrNoRows) {
		return httpErr(http.StatusUnauthorized, "Usuario nao encontrado.")
	}
	if err != nil {
		return err
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": u})
	return nil
}
