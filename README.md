# MediControl

![versão](https://img.shields.io/badge/vers%C3%A3o-2.3.1-b5650f) ![Go](https://img.shields.io/badge/Go-1.26-00ADD8) ![React](https://img.shields.io/badge/React-19-61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6) ![SQLite](https://img.shields.io/badge/SQLite-3-003B57) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)

Aplicação web para controle de medicamentos e métricas de saúde (pressão, glicemia, frequência cardíaca e peso), com leitura automática de receitas (PDF ou foto) por OCR.

> Projeto acadêmico. Ferramenta de organização pessoal: **não substitui orientação médica**.

**Autor:** Matheus Vitor Lourenço Schionato

## Sumário

- [Telas](#telas)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [O que é necessário](#o-que-é-necessário)
- [Como rodar com Docker](#como-rodar-com-docker-recomendado)
- [Como rodar sem Docker](#como-rodar-sem-docker-desenvolvimento)
- [Configuração](#configuração)
- [Testes](#testes)
- [Arquitetura](#arquitetura)
- [Banco de dados](#banco-de-dados)
- [API](#api)
- [Regras de negócio](#regras-de-negócio)
- [Segurança](#segurança)
- [Problemas comuns](#problemas-comuns)

## Telas

| Login | Dashboard |
|---|---|
| ![Tela de login](docs/img/login.png) | ![Dashboard](docs/img/dashboard-claro.png) |

| Tema escuro | Medicamentos |
|---|---|
| ![Dashboard no tema escuro](docs/img/dashboard-escuro.png) | ![Medicamentos](docs/img/medicamentos.png) |

| Agenda | Estoque |
|---|---|
| ![Agenda](docs/img/agenda.png) | ![Estoque](docs/img/estoque.png) |

| Saúde | Relatórios |
|---|---|
| ![Métricas de saúde](docs/img/saude.png) | ![Relatórios](docs/img/relatorios.png) |

## Funcionalidades

- **Conta:** cadastro e login com JWT, além de conta de demonstração.
- **Dashboard:** resumo do dia, próximo lembrete, alertas de estoque e histórico recente.
- **Medicamentos:** cadastro, edição e exclusão com tipo, dosagem, horários, estoque, período e observações.
- **Agenda:** doses por dia, marcadas como tomada, pulada ou adiada (15 min, 30 min ou 1 h), com opção de desfazer.
- **Estoque:** baixa automática a cada dose tomada, estoque mínimo configurável, alertas e reposição.
- **Histórico:** filtros por situação e período (7, 14 ou 30 dias).
- **Saúde:** registro de métricas com gráfico de evolução em SVG.
- **Receitas:** envio de PDF ou foto, leitura por OCR, revisão e cadastro.
- **Relatórios:** adesão ao tratamento por dia e por medicamento, com impressão.
- **Lembretes:** notificações do navegador enquanto o app estiver aberto.
- **Interface:** tema claro e escuro, responsiva para celular.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Front-end | React 19, TypeScript, Vite, SASS + CSS Modules, React Router, Context API e Hooks (próprios e nativos) |
| Back-end | Go (`net/http`), JWT e bcrypt |
| Banco de dados | SQLite (`database/sql`, driver `modernc` em Go puro) |
| OCR | Tesseract (português) e `pdftotext` (Poppler) |
| Deploy | Docker Compose e Nginx |
| APIs do navegador | Notification, File/Drag and Drop, localStorage e Print |

## O que é necessário

Escolha **uma** das duas formas de rodar.

| Forma | Programas necessários |
|---|---|
| **Docker** (mais simples) | [Git](https://git-scm.com/) e [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou Docker Engine com Compose) |
| **Sem Docker** | [Git](https://git-scm.com/), [Go 1.26+](https://go.dev/dl/) e [Node.js 22.12+](https://nodejs.org/) |

Para a leitura de receitas **sem Docker**, instale também o Tesseract (com o idioma português) e o Poppler. O restante do sistema funciona sem eles.

Baixe o projeto:

```bash
git clone https://github.com/MvitorLS/medicontrol-faculdade.git
cd medicontrol-faculdade
```

## Como rodar com Docker (recomendado)

**1. Crie o arquivo `.env`** na raiz do projeto, com um segredo longo e aleatório (obrigatório):

```env
JWT_SECRET=troque-por-um-texto-longo-e-aleatorio
```

**2. Suba a aplicação:**

```bash
docker compose up -d --build
```

**3. Crie a conta de demonstração** (apenas na primeira vez):

```bash
docker compose exec backend /app/medicontrol seed
```

**4. Acesse** http://localhost:8080

| Conta de demonstração | |
|---|---|
| E-mail | `teste@teste.teste` |
| Senha | `teste123` |

Comandos úteis:

```bash
docker compose ps          # situação dos containers
docker compose logs -f     # acompanhar os logs
docker compose down        # parar (os dados são mantidos)
docker compose down -v     # parar e APAGAR o banco de dados
```

> O comando `seed` recria a conta de demonstração: o que foi alterado nela é apagado. As outras contas não são afetadas.

## Como rodar sem Docker (desenvolvimento)

São necessários **dois terminais** abertos ao mesmo tempo.

**Terminal 1: back-end (porta 3001)**

```bash
cd backend
go run . seed     # cria a conta de demonstração (primeira vez)
go run .
```

**Terminal 2: front-end (porta 5173)**

```bash
cd frontend
npm install
npm run dev
```

Acesse http://localhost:5173. O Vite encaminha as chamadas de `/api` para o back-end.

### Instalação do OCR (opcional)

| Sistema | Como instalar |
|---|---|
| Ubuntu / Debian | `sudo apt install tesseract-ocr tesseract-ocr-por poppler-utils` |
| macOS (Homebrew) | `brew install tesseract tesseract-lang poppler` |
| Windows | Instale o [Tesseract](https://github.com/UB-Mannheim/tesseract/wiki) (marque o idioma português) e o [Poppler](https://github.com/oschwartz10612/poppler-windows/releases), e adicione as duas pastas ao `PATH` |

## Configuração

Variáveis do `docker compose` (arquivo `.env`):

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `JWT_SECRET` | sim | — | Segredo usado para assinar os tokens de login |
| `MEDICONTROL_BIND` | não | `0.0.0.0` | IP em que a porta é publicada |
| `MEDICONTROL_PORT` | não | `8080` | Porta de acesso |

Variáveis do back-end (ao rodar sem Docker):

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `3001` | Porta da API |
| `DB_PATH` | `data/database.sqlite` | Arquivo do banco |
| `APP_ENV` | vazio | Com `production`, `JWT_SECRET` passa a ser obrigatório |
| `CORS_ORIGIN` | vazio (desligado) | Necessário só se o front e a API ficarem em origens diferentes |

## Testes

```bash
cd backend && go test ./...                    # testes da API e do leitor de receitas
cd frontend && npm run build && npm run lint   # checagem de tipos, build e lint
```

## Arquitetura

```
Navegador ──► Nginx (React compilado) ──/api──► API em Go ──► SQLite
                                                    └──────► Tesseract / pdftotext
```

```
medicontrol-faculdade/
├── backend/
│   ├── main.go            # servidor e rotas
│   ├── auth.go            # cadastro, login e JWT
│   ├── limiter.go         # limite de tentativas de login
│   ├── medications.go     # CRUD e reposição
│   ├── schedule.go        # agenda, doses e histórico
│   ├── stock.go           # regras de estoque
│   ├── stats.go           # relatório de adesão
│   ├── metrics.go         # métricas de saúde
│   ├── prescriptions.go   # envio de receitas
│   ├── ocr.go             # leitura de texto
│   ├── parser.go          # interpretação da receita
│   ├── db.go              # esquema e migrações
│   ├── models.go / httpx.go / seed.go
│   └── *_test.go          # testes
├── frontend/src/
│   ├── pages/             # telas
│   ├── components/        # componentes reutilizáveis
│   ├── context/           # autenticação, dados, tema e avisos
│   ├── hooks/             # useAsync, useDebounce, useReminders
│   ├── services/          # ApiClient e endpoints
│   ├── styles/            # variáveis e estilos globais
│   └── utils/             # datas e doses
├── docs/img/              # capturas de tela
└── docker-compose.yml
```

## Banco de dados

| Tabela | Conteúdo | Campos principais |
|---|---|---|
| `usuarios` | contas | nome, e-mail (único), hash da senha |
| `medicamentos` | tratamentos | dosagem, horários, estoque, estoque mínimo, início e fim |
| `doses` | o que aconteceu com cada dose | data, hora, situação, horário adiado, unidades baixadas |
| `metricas` | medições de saúde | tipo, valores, data da medição |

Cada usuário tem vários medicamentos e métricas, e cada medicamento tem várias doses. A exclusão é em cascata. O banco é criado e atualizado automaticamente quando a API inicia.

## API

Todas as rotas, exceto saúde, cadastro e login, exigem o cabeçalho `Authorization: Bearer <token>`.

| Método | Rota | Função |
|---|---|---|
| GET | `/api/health` | situação da API |
| POST | `/api/auth/register` | criar conta |
| POST | `/api/auth/login` | entrar |
| GET | `/api/auth/me` | usuário atual |
| GET, POST | `/api/medications` | listar e cadastrar |
| PUT, DELETE | `/api/medications/{id}` | editar e excluir |
| POST | `/api/medications/{id}/restock` | repor estoque |
| GET | `/api/schedule` | agenda do dia |
| POST | `/api/doses` | marcar dose (`taken`, `skipped`, `snoozed` ou `pending`) |
| GET | `/api/history` | histórico |
| GET | `/api/reports/adherence` | relatório de adesão |
| GET, POST | `/api/metrics` | listar e registrar métricas |
| DELETE | `/api/metrics/{id}` | excluir métrica |
| POST | `/api/prescriptions/scan` | ler receita (campo `file`, até 10 MB) |

As rotas de agenda, histórico e relatórios recebem `today` (AAAA-MM-DD) e `now` (HH:MM) do navegador, para respeitar o fuso do usuário.

## Regras de negócio

- A agenda é calculada a partir dos horários e do período de cada medicamento.
- Dose de dia anterior sem registro aparece como **esquecida**.
- Não é possível registrar doses futuras.
- **Desfazer** devolve ao estoque exatamente o que foi baixado.
- Mudar os horários não altera o histórico.
- O alerta de estoque usa o **estoque mínimo**; se ele for 0, avisa quando restarem 3 dias ou menos.
- Na pressão arterial, a sistólica precisa ser maior que a diastólica.

## Segurança

- Senhas armazenadas com bcrypt.
- Tokens JWT com validade de 7 dias.
- Bloqueio de 15 minutos após 10 tentativas de login erradas (mesmo IP e e-mail).
- CORS desligado por padrão.
- Cada usuário acessa apenas os próprios dados.
- O arquivo da receita é descartado depois da leitura.

## Problemas comuns

| Problema | Solução |
|---|---|
| `Defina JWT_SECRET no ambiente ou no arquivo .env` | Crie o arquivo `.env` (passo 1 do Docker) |
| Porta 8080 ocupada | Defina `MEDICONTROL_PORT=8081` no `.env` |
| Login de demonstração não funciona | Rode o comando `seed` |
| "Leitura de receitas indisponível" | Instale o Tesseract e o Poppler ou use o Docker |
| Front-end sem conexão com o servidor | Confira se o back-end está rodando na porta 3001 |
| PDF não é lido | PDF digitalizado não tem texto: envie uma foto da receita |
| Lembretes não aparecem | Permita as notificações no navegador e mantenha a aba aberta |
