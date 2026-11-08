import 'dotenv/config';
import { app } from './app';
import { syncDatabase } from './config/migrate';
import './models';

const PORT = Number(process.env.PORT) || 3001;

syncDatabase()
  .then(() => {
    app.listen(PORT, () => console.log(`MediControl API rodando na porta ${PORT}`));
  })
  .catch((err) => {
    console.error('Erro ao iniciar o banco de dados:', err);
    process.exit(1);
  });
