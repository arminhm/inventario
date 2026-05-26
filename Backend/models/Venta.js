module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Venta",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      id_usuario: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      total: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      fecha: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      metodo_pago: {
      type: DataTypes.STRING,
      defaultValue: 'efectivo'
    },
    },
    {
      tableName: "ventas",
      timestamps: false,
    }
  );
};
