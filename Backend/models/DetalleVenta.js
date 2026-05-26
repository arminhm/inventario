module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "DetalleVenta",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      id_venta: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      id_producto: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
      },
      cantidad: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      precio_unitario: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
    },
    {
      tableName: "detalle_ventas",
      timestamps: false,
    }
  );
};
