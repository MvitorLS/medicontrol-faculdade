const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Usuario = require('./Usuario');

const Medicamento = sequelize.define('Medicamento', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  nome: {
    type: DataTypes.STRING,
    allowNull: false
  },
  dosagem: {
    type: DataTypes.STRING,
    allowNull: false
  },
  horario: {
    type: DataTypes.STRING,
    allowNull: false // ex: "08:00" ou "08:00, 20:00"
  },
  frequencia: {
    type: DataTypes.STRING,
    defaultValue: '1x ao dia'
  },
  instrucoes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  tomadoHoje: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'tomado_hoje'
  },
  ativo: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'medicamentos',
  timestamps: true
});

Usuario.hasMany(Medicamento, { foreignKey: 'usuarioId', as: 'medicamentos', onDelete: 'CASCADE' });
Medicamento.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

module.exports = Medicamento;
