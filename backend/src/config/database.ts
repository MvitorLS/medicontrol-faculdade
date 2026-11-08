import fs from 'fs';
import path from 'path';
import { Sequelize } from 'sequelize';

// Banco relacional local (SQLite) acessado pelo ORM Sequelize.
// Em producao o arquivo fica num volume Docker (DB_PATH=/data/database.sqlite).
const storage = process.env.DB_PATH || path.join(process.cwd(), 'data', 'database.sqlite');
fs.mkdirSync(path.dirname(storage), { recursive: true });

export const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage,
  logging: false,
});
