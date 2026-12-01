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

func (server *Server) signToken(userID int64) (string, error) {
	claims := jwt.RegisteredClaims{
		Subject:   strconv.FormatInt(userID, 10),
		IssuedAt:  jwt.NewNumericDate(time.Now()),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(7 * 24 * time.Hour)),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(server.secret)
}

// auth exige o header "Authorization: Bearer <token>" e guarda o id do usuario no contexto.
func (server *Server) auth(next handler) handler {
	return func(response http.ResponseWriter, request *http.Request) error {
		header := request.Header.Get("Authorization")
		if !strings.HasPrefix(header, "Bearer ") || len(header) <= 7 {
			return httpErr(http.StatusUnauthorized, "Token nao informado.")
		}
		claims := &jwt.RegisteredClaims{}
		_, err := jwt.ParseWithClaims(header[7:], claims,
			func(*jwt.Token) (any, error) { return server.secret, nil },
			jwt.WithValidMethods([]string{"HS256"}))
		if err != nil {
			return httpErr(http.StatusUnauthorized, "Sessao expirada. Entre novamente.")
		}
		id, err := strconv.ParseInt(claims.Subject, 10, 64)
		if err != nil {
			return httpErr(http.StatusUnauthorized, "Sessao expirada. Entre novamente.")
		}
		return next(response, request.WithContext(context.WithValue(request.Context(), ctxKey{}, id)))
	}
}

func userID(request *http.Request) int64 {
	id, _ := request.Context().Value(ctxKey{}).(int64)
	return id
}

type credentials struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (server *Server) authResponse(response http.ResponseWriter, status int, user User) error {
	token, err := server.signToken(user.ID)
	if err != nil {
		return err
	}
	writeJSON(response, status, map[string]any{"token": token, "user": user})
	return nil
}

func (server *Server) register(response http.ResponseWriter, request *http.Request) error {
	var input credentials
	if err := decodeJSON(response, request, &input); err != nil {
		return err
	}
	name := strings.TrimSpace(input.Name)
	email := strings.ToLower(strings.TrimSpace(input.Email))

	if len([]rune(name)) < 2 {
		return httpErr(http.StatusBadRequest, "Informe seu nome.")
	}
	if !emailRE.MatchString(email) {
		return httpErr(http.StatusBadRequest, "E-mail invalido.")
	}
	if len(input.Password) < 6 {
		return httpErr(http.StatusBadRequest, "A senha precisa ter ao menos 6 caracteres.")
	}

	if len(input.Password) > 72 {
		return httpErr(http.StatusBadRequest, "A senha pode ter no maximo 72 bytes.")
	}

	var exists int
	err := server.db.QueryRowContext(request.Context(), "SELECT 1 FROM usuarios WHERE email = ?", email).Scan(&exists)
	if err == nil {
		return httpErr(http.StatusConflict, "Ja existe uma conta com esse e-mail.")
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), 10)
	if err != nil {
		return err
	}
	res, err := server.db.ExecContext(request.Context(),
		"INSERT INTO usuarios (name, email, passwordHash) VALUES (?, ?, ?)", name, email, string(hash))
	if err != nil {
		// dois cadastros simultaneos: a restricao UNIQUE do banco barra o segundo
		if strings.Contains(err.Error(), "UNIQUE constraint failed") {
			return httpErr(http.StatusConflict, "Ja existe uma conta com esse e-mail.")
		}
		return err
	}
	id, _ := res.LastInsertId()
	return server.authResponse(response, http.StatusCreated, User{ID: id, Name: name, Email: email})
}

func (server *Server) login(response http.ResponseWriter, request *http.Request) error {
	var input credentials
	if err := decodeJSON(response, request, &input); err != nil {
		return err
	}
	email := strings.ToLower(strings.TrimSpace(input.Email))

	key := clientIP(request) + "|" + email
	if !server.logins.attempt(key) {
		return httpErr(http.StatusTooManyRequests, "Muitas tentativas. Aguarde 15 minutos e tente novamente.")
	}

	var user User
	err := server.db.QueryRowContext(request.Context(),
		"SELECT id, name, email, passwordHash FROM usuarios WHERE email = ?", email).
		Scan(&user.ID, &user.Name, &user.Email, &user.PasswordHash)
	if errors.Is(err, sql.ErrNoRows) ||
		(err == nil && bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(input.Password)) != nil) {
		return httpErr(http.StatusUnauthorized, "E-mail ou senha incorretos.")
	}
	if err != nil {
		return err
	}
	server.logins.success(key)
	return server.authResponse(response, http.StatusOK, user)
}

func (server *Server) me(response http.ResponseWriter, request *http.Request) error {
	var user User
	err := server.db.QueryRowContext(request.Context(),
		"SELECT id, name, email FROM usuarios WHERE id = ?", userID(request)).Scan(&user.ID, &user.Name, &user.Email)
	if errors.Is(err, sql.ErrNoRows) {
		return httpErr(http.StatusUnauthorized, "Usuario nao encontrado.")
	}
	if err != nil {
		return err
	}
	writeJSON(response, http.StatusOK, map[string]any{"user": user})
	return nil
}
