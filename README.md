# MediControl

Controle de medicamentos e métricas de saúde (pressão, glicemia, frequência cardíaca e peso), com leitura automática de receitas (PDF ou foto) por OCR.

> Projeto acadêmico. Ferramenta de organização pessoal: **não substitui orientação médica**.

## Stack

| Camada | Tecnologias |
|---|---|
| Front-end | React 19, TypeScript, Vite, SASS + CSS Modules, Context API, Hooks (`useState`, `useEffect`, `useContext`, `useRef`, `useMemo`, `useCallback` e hooks próprios), React Router |
| Back-end | Node.js, Express 5, TypeScript (POO com classes de serviço), JWT + bcrypt, multer |
| Banco de dados | SQLite via Sequelize |
| OCR | tesseract.js (local, idioma português) + pdf-parse |
| APIs do navegador | Notification API (lembretes), File/Drag & Drop, localStorage, Print |

## Funcionalidades

- Login e cadastro (JWT).
- CRUD de medicamentos (tipo, dosagem, horários, estoque, período).
- Agenda diária/semanal com marcação de dose tomada/pulada/desfazer; estoque baixa sozinho.
- Histórico com filtros, alertas de estoque baixo e reposição.
- Métricas de saúde com gráfico de evolução (SVG feito à mão).
- Leitura de receita: envia PDF/foto, o OCR extrai os medicamentos, você revisa e cadastra.
- Relatórios de adesão ao tratamento.
- Lembretes via Notification API.

## Como rodar (desenvolvimento)

```bash
# back-end (porta 3001)
cd backend && npm install
npm run seed      # cria o usuário demo
npm run dev

# front-end (porta 5173, proxy /api -> 3001)
cd frontend && npm install
npm run dev
```

Conta de demonstração: `demo@medicontrol.com` / `demo1234`

Testes do back-end: `cd backend && npm test`

## Docker

```bash
JWT_SECRET=um-segredo-forte docker compose up -d --build
# http://localhost:8080
```

O banco fica no volume `medicontrol-data`. Para criar o usuário demo no container:
`docker compose exec backend node dist/seed.js`

## Estrutura

```
backend/src   config/ models/ services/ (ScheduleService, StockService, StatsService, PrescriptionParser, OcrService) routes/ middleware/
frontend/src  components/ pages/ context/ hooks/ services/ (ApiClient) styles/
```
