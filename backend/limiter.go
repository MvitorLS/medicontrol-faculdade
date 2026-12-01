package main

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const (
	maxFailures   = 10
	failureWindow = 15 * time.Minute
)

type failure struct {
	count   int
	resetAt time.Time
}

// loginLimiter bloqueia por 15 minutos apos 10 senhas erradas do mesmo IP para o mesmo e-mail.
// O valor zero esta pronto para uso.
type loginLimiter struct {
	mu       sync.Mutex
	failures map[string]*failure
}

// attempt reserva uma tentativa e diz se ela e permitida. A reserva e feita antes de
// conferir a senha para que pedidos simultaneos nao furem o limite.
func (l *loginLimiter) attempt(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if l.failures == nil {
		l.failures = map[string]*failure{}
	}
	for k, f := range l.failures {
		if now.After(f.resetAt) {
			delete(l.failures, k)
		}
	}
	f := l.failures[key]
	if f == nil {
		f = &failure{resetAt: now.Add(failureWindow)}
		l.failures[key] = f
	}
	if f.count >= maxFailures {
		return false
	}
	f.count++
	return true
}

// success zera a contagem depois de um login correto.
func (l *loginLimiter) success(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.failures, key)
}

// clientIP usa o ultimo item do X-Forwarded-For, que e o acrescentado pelo nginx.
// O backend nao e publicado fora da rede do compose.
func clientIP(request *http.Request) string {
	if forwarded := request.Header.Get("X-Forwarded-For"); forwarded != "" {
		parts := strings.Split(forwarded, ",")
		return strings.TrimSpace(parts[len(parts)-1])
	}
	host, _, err := net.SplitHostPort(request.RemoteAddr)
	if err != nil {
		return request.RemoteAddr
	}
	return host
}
