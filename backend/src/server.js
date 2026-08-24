require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sequelize = require('./config/database');

const authRoutes = require('./routes/auth');
const medicamentosRoutes = require('./routes/medicamentos');

const app = express();

// Middlewares de Segurança OWASP
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.removeHeader('X-Powered-By');
  next();
});

// Middlewares
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rotas da API
app.use('/api/auth', authRoutes);
app.use('/api/medicamentos', medicamentosRoutes);

// Rota de teste e saúde
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    projeto: 'MediControl - IFPR',
    banco: 'SQLite Relacional Local (Sequelize ORM)'
  });
});

const PORT = process.env.PORT || 3001;

// Sincroniza tabelas locais e inicia o servidor
sequelize.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🏥 MediControl Backend rodando em http://localhost:${PORT}`);
    console.log(`🗄️  Banco de Dados Relacional Local (SQLite) iniciado com sucesso!\n`);
  });
}).catch(err => {
  console.error('❌ Erro ao inicializar o banco de dados:', err.message);
});

