# 🏥 MediControl — Sistema de Controle de Medicamentos

> **Projeto Final Acadêmico — Programação / Desenvolvimento Web (IFPR)**  
> **Objetivo:** Aplicação Fullstack com Frameworks e Banco de Dados Relacional Local (**Critério Nota A**).

---

## 🎯 Proposta do Projeto
O **MediControl** é um sistema web desenvolvido para auxiliar pacientes e cuidadores no controle e organização de remédios diários. O usuário pode criar uma conta, cadastrar seus medicamentos com dosagem, horário e instruções, acompanhar o progresso diário de doses tomadas em tempo real e gerenciar seu tratamento de forma simples e intuitiva.

---

## 🚀 Arquitetura e Tecnologias

### 1. Front-end (Framework)
* **React 19** + **Vite**
* Interface moderna, responsiva e rápida (sem recarregar a página - SPA).
* Ícones vetoriais com **Lucide React**.
* Barra de progresso dinâmica calculando a taxa de doses tomadas no dia.

### 2. Back-end (Framework)
* **Node.js** + **Express**
* API RESTful com rotas autenticadas e protegidas via **JSON Web Tokens (JWT)**.
* Criptografia de senhas com **Bcrypt.js**.
* Endpoints para cadastro/login e CRUD completo de medicamentos.

### 3. Banco de Dados Relacional
* **SQLite Relacional** gerenciado pelo ORM **Sequelize**.
* Execução **100% local e offline**, criando automaticamente o arquivo `database.sqlite` com tabelas relacionais de `usuarios` e `medicamentos`.

---

## 💻 Como Rodar o Projeto

### Passo 1: Iniciar o Back-end
Abra um terminal na pasta do backend:
```bash
cd backend
npm install
npm start
```
O backend iniciará em: `http://localhost:3001`

### Passo 2: Iniciar o Front-end
Abra outro terminal na pasta do frontend:
```bash
cd frontend
npm install
npm run dev
```
Abra o navegador em: **`http://localhost:5173`**

---

## 🧪 Como Testar

1. Acesse `http://localhost:5173`.
2. Faça login com o usuário de teste:
   * **E-mail:** `matheus@teste.com`
   * **Senha:** `123456`
   *(Ou clique em **Cadastre-se** e crie uma nova conta com qualquer e-mail/senha).*
3. No painel, clique em **"Novo Medicamento"** para cadastrar seu primeiro remédio (Ex: *Losartana 50mg às 08:00*).
4. Clique no botão **"Tomar Dose"** no cartão do remédio:
   * A barra de progresso diário atualizará automaticamente para **100%**.
   * Os dados serão salvos em tempo real no banco de dados local.

---

## 📋 Atendimento aos Critérios de Avaliação (Nota A)

| Requisito do Professor | Implementação no Projeto |
| :--- | :--- |
| **Front-end com Framework** | Implementado com **React 19 + Vite** (SPA, Componentes, Hooks). |
| **Back-end com Framework** | Implementado com **Node.js + Express** (API REST, JWT, Bcrypt). |
| **Banco de Dados** | **SQLite Relacional** conectado via **Sequelize ORM** (Modelagem relacional, chaves estrangeiras). |
