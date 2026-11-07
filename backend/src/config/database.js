const path = require('path');
const { Sequelize } = require('sequelize');

// Banco de Dados 100% Local (SQLite via Sequelize ORM)
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: process.env.DB_PATH || path.join(__dirname, '..', '..', 'database.sqlite'),
  logging: false
});

module.exports = sequelize;
