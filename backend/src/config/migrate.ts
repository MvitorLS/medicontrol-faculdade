import { DataTypes } from 'sequelize';
import { sequelize } from './database';

/**
 * Sincroniza as tabelas e adiciona colunas novas em bancos ja existentes
 * (sync() sozinho nao altera tabelas que ja foram criadas).
 */
export async function syncDatabase(): Promise<void> {
  await sequelize.sync();
  const qi = sequelize.getQueryInterface();

  const additions: Array<[string, string, object]> = [
    ['medicamentos', 'initialQuantity', { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }],
    ['medicamentos', 'minStock', { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }],
    ['doses', 'snoozedUntil', { type: DataTypes.STRING(5), allowNull: true }],
    ['medicamentos', 'scheduleSince', { type: DataTypes.DATEONLY, allowNull: true }],
    ['doses', 'unitsDeducted', { type: DataTypes.INTEGER, allowNull: true }],
  ];

  for (const [table, column, definition] of additions) {
    const columns = await qi.describeTable(table);
    if (!(column in columns)) {
      await qi.addColumn(table, column, definition as never);
      if (table === 'medicamentos') {
        // bancos antigos: usa a quantidade atual como inicial e 3 dias de uso como minimo
        if (column === 'initialQuantity') await sequelize.query('UPDATE medicamentos SET initialQuantity = quantity');
        if (column === 'minStock') {
          await sequelize.query(
            "UPDATE medicamentos SET minStock = MAX(1, unitsPerDose * json_array_length(times) * 3)",
          );
        }
      }
    }
  }
}
