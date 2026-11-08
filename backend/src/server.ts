import 'dotenv/config';
import { app } from './app';
import { sequelize } from './config/database';
import './models';

const PORT = Number(process.env.PORT) || 3001;

sequelize
  .sync()
  .then(() => {
    app.listen(PORT, () => console.log(`MediControl API rodando na porta ${PORT}`));
  })
  .catch((err) => {
    console.error('Erro ao iniciar o banco de dados:', err);
    process.exit(1);
  });
