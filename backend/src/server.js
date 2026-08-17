require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sequelize = require('./config/database');

const authRoutes = require('./routes/auth');
const medicamentosRoutes = require('./routes/medicamentos');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Rotas da API
app.use('/api/auth', authRoutes);
app.use('/api/medicamentos', medicamentosRoutes);

// Rota de teste e saúde
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    projeto: 'MediControl - IFPR',
    banco: 'Supabase PostgreSQL'
  });
});

const PORT = process.env.PORT || 3001;

// Sincroniza tabelas com o Supabase e inicia o servidor
sequelize.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🏥 MediControl Backend rodando em http://localhost:${PORT}`);
    console.log(`🗄️  Banco de Dados Supabase (PostgreSQL) conectado com sucesso!\n`);
  });
}).catch(err => {
  console.error('❌ Erro ao conectar ao banco de dados:', err.message);
});
