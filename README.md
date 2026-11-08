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

- Login e cadastro (JWT); conta de demonstração identificada na tela.
- Visão geral com resumo do dia, agenda por período, alertas e medicamentos ativos.
- CRUD de medicamentos em página própria (novo/editar) com validação e confirmação ao excluir.
- Doses: tomei, adiar (15 min, 30 min, 1 h), não tomei e desfazer; o estoque baixa sozinho.
- Estoque inicial, atual e mínimo, com alertas de estoque baixo, fim de tratamento e doses pendentes.
- Agenda em calendário mensal com a lista de doses do dia.
- Histórico, relatórios de adesão e métricas de saúde com gráfico SVG feito à mão.
- Leitura de receita: PDF/foto, OCR local (Tesseract), revisão e cadastro.
- Lembretes via Notification API; navegação inferior no celular e acessibilidade (foco, rótulos, contraste).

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
