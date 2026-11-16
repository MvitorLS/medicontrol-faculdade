package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite" // driver SQLite em Go puro (sem CGO)
)

type sqlite = sql.DB

const schema = `
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS medicamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userId INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'comprimido',
  dosage TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 0,
  unitsPerDose INTEGER NOT NULL DEFAULT 1,
  times TEXT NOT NULL,
  startDate TEXT NOT NULL,
  endDate TEXT,
  notes TEXT,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS doses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userId INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  medicationId INTEGER NOT NULL REFERENCES medicamentos(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL,
  takenAt TEXT,
  UNIQUE (medicationId, date, time)
);
CREATE INDEX IF NOT EXISTS idx_doses_user_date ON doses (userId, date);
CREATE TABLE IF NOT EXISTS metricas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userId INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  value REAL NOT NULL,
  value2 REAL,
  measuredAt TEXT NOT NULL,
  note TEXT
);
CREATE INDEX IF NOT EXISTS idx_metricas_user_type ON metricas (userId, type, measuredAt);
`

// openDB abre (e cria, se preciso) o banco SQLite. Em producao fica num volume Docker.
func openDB(path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	dsn := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)&_txlock=immediate", path)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	if _, err := db.Exec(schema); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

func mustOpenDB() *sql.DB {
	db, err := openDB(getenv("DB_PATH", filepath.Join("data", "database.sqlite")))
	if err != nil {
		log.Fatalf("Erro ao iniciar o banco de dados: %v", err)
	}
	return db
}
