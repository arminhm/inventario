module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Compra",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      id_producto: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      precio_compra: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      lugar_compra: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      fecha_compra: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      cantidad: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      fecha_registro: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "compras",
      timestamps: false,
    }
  );
};
