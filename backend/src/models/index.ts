import {
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database';

export const MEDICATION_TYPES = [
  'comprimido',
  'capsula',
  'gotas',
  'xarope',
  'injecao',
  'pomada',
  'outro',
] as const;
export type MedicationType = (typeof MEDICATION_TYPES)[number];

export const METRIC_TYPES = ['pressao', 'glicemia', 'frequencia', 'peso'] as const;
export type MetricType = (typeof METRIC_TYPES)[number];

export type DoseStatus = 'taken' | 'skipped' | 'snoozed' | 'missed';

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare email: string;
  declare passwordHash: string;
}

export class Medication extends Model<
  InferAttributes<Medication>,
  InferCreationAttributes<Medication>
> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare name: string;
  declare type: MedicationType;
  declare dosage: string;
  declare quantity: number; // unidades em estoque (quantidade atual)
  declare initialQuantity: number; // quantidade inicial da caixa/tratamento
  declare minStock: number; // alerta quando quantity <= minStock
  declare unitsPerDose: number; // unidades consumidas a cada dose
  declare times: string[]; // horarios "HH:MM"
  declare startDate: string; // YYYY-MM-DD
  declare endDate: string | null;
  declare notes: string | null;
  declare scheduleSince: CreationOptional<string | null>; // os horários atuais valem a partir desta data
  declare active: CreationOptional<boolean>;
}

export class DoseLog extends Model<InferAttributes<DoseLog>, InferCreationAttributes<DoseLog>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare medicationId: number;
  declare date: string; // YYYY-MM-DD
  declare time: string; // HH:MM
  declare status: DoseStatus;
  declare takenAt: Date | null;
  declare snoozedUntil: string | null; // HH:MM, quando adiada
  declare unitsDeducted: CreationOptional<number | null>; // quanto saiu do estoque ao tomar
}

export class Metric extends Model<InferAttributes<Metric>, InferCreationAttributes<Metric>> {
  declare id: CreationOptional<number>;
  declare userId: number;
  declare type: MetricType;
  declare value: number;
  declare value2: number | null; // diastolica, quando for pressao
  declare measuredAt: Date;
  declare note: string | null;
}

User.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(160), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
  },
  { sequelize, tableName: 'usuarios' },
);

Medication.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'comprimido' },
    dosage: { type: DataTypes.STRING(60), allowNull: false, defaultValue: '' },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    initialQuantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    minStock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    unitsPerDose: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    times: { type: DataTypes.JSON, allowNull: false },
    startDate: { type: DataTypes.DATEONLY, allowNull: false },
    endDate: { type: DataTypes.DATEONLY, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    scheduleSince: { type: DataTypes.DATEONLY, allowNull: true },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { sequelize, tableName: 'medicamentos' },
);

DoseLog.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    medicationId: { type: DataTypes.INTEGER, allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    time: { type: DataTypes.STRING(5), allowNull: false },
    status: { type: DataTypes.STRING(10), allowNull: false },
    takenAt: { type: DataTypes.DATE, allowNull: true },
    snoozedUntil: { type: DataTypes.STRING(5), allowNull: true },
    unitsDeducted: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: 'doses',
    indexes: [{ unique: true, fields: ['medicationId', 'date', 'time'] }],
  },
);

Metric.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    type: { type: DataTypes.STRING(20), allowNull: false },
    value: { type: DataTypes.FLOAT, allowNull: false },
    value2: { type: DataTypes.FLOAT, allowNull: true },
    measuredAt: { type: DataTypes.DATE, allowNull: false },
    note: { type: DataTypes.STRING(200), allowNull: true },
  },
  { sequelize, tableName: 'metricas' },
);

// Relacionamentos (chaves estrangeiras)
User.hasMany(Medication, { foreignKey: 'userId', onDelete: 'CASCADE' });
Medication.belongsTo(User, { foreignKey: 'userId' });
Medication.hasMany(DoseLog, { foreignKey: 'medicationId', onDelete: 'CASCADE' });
DoseLog.belongsTo(Medication, { foreignKey: 'medicationId' });
User.hasMany(DoseLog, { foreignKey: 'userId', onDelete: 'CASCADE' });
User.hasMany(Metric, { foreignKey: 'userId', onDelete: 'CASCADE' });
Metric.belongsTo(User, { foreignKey: 'userId' });
