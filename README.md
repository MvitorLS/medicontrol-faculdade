# MediControl

![versão](https://img.shields.io/badge/vers%C3%A3o-2.2.0-0d9488) ![Go](https://img.shields.io/badge/Go-1.26-00ADD8) ![React](https://img.shields.io/badge/React-19-61DAFB)

Controle de medicamentos e métricas de saúde (pressão, glicemia, frequência cardíaca e peso), com leitura automática de receitas (PDF ou foto) por OCR.

> Projeto acadêmico. Ferramenta de organização pessoal: **não substitui orientação médica**.

## Stack

| Camada | Tecnologias |
|---|---|
| Front-end | React 19, TypeScript, Vite, SASS + CSS Modules, Context API, Hooks (`useState`, `useEffect`, `useContext`, `useRef`, `useMemo`, `useCallback` e hooks próprios), React Router |
| Back-end | Go (net/http, structs e métodos para os serviços), JWT + bcrypt |
| Banco de dados | SQLite (database/sql, driver modernc em Go puro) |
| OCR | Tesseract (português) e pdftotext, instalados no container |
| APIs do navegador | Notification API (lembretes), File/Drag & Drop, localStorage, Print |

## Funcionalidades

- Login e cadastro (JWT).
- CRUD de medicamentos (tipo, dosagem, horários, estoque, período).
- Agenda diária/semanal com marcação de dose tomada/pulada/adiada (15 min, 30 min, 1 h) e desfazer; estoque baixa sozinho e o desfazer devolve só o que saiu.
- Histórico com filtros (preservado ao mudar horários), estoque mínimo configurável, alertas e reposição.
- Limite de tentativas de login (10 erros em 15 min) e CORS desligado por padrão.
- Métricas de saúde com gráfico de evolução (SVG feito à mão).
- Leitura de receita: envia PDF/foto, o OCR extrai os medicamentos, você revisa e cadastra.
- Relatórios de adesão ao tratamento.
- Lembretes via Notification API.

## Como rodar (desenvolvimento)

```bash
# back-end (porta 3001) - requer Go 1.26+
cd backend
go run . seed     # cria o usuário demo
go run .

# front-end (porta 5173, proxy /api -> 3001)
cd frontend && npm install
npm run dev
```

Conta de demonstração: `teste@teste.teste` / `teste123`

Testes do back-end: `cd backend && go test ./...`

Para ler receitas fora do Docker, instale `tesseract-ocr`, `tesseract-ocr-por` e `poppler-utils`.

## Docker

```bash
JWT_SECRET=um-segredo-forte docker compose up -d --build
# http://localhost:8080
```

O banco fica no volume `medicontrol-data`. Para criar o usuário demo no container:
`docker compose exec backend /app/medicontrol seed`

## Estrutura

```
backend/      main.go (rotas) auth.go medications.go metrics.go schedule.go stock.go stats.go parser.go ocr.go prescriptions.go db.go seed.go
frontend/src  components/ pages/ context/ hooks/ services/ (ApiClient) styles/
```

`JWT_SECRET` é obrigatório no compose. `CORS_ORIGIN` só é necessário se o front e a API ficarem em origens diferentes.

Variáveis opcionais do compose: `MEDICONTROL_BIND` (IP em que a porta é publicada, padrão `0.0.0.0`) e `MEDICONTROL_PORT` (padrão `8080`).
