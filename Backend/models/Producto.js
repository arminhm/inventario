module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Producto",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      codigo: {
        type: DataTypes.STRING(100),
        unique: true,
        allowNull: true,
      },
      nombre_producto: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      precio: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      cantidad: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      precio_compra: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      lugar_compra: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      fecha_compra: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      fecha_creacion: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      es_sin_codigo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      modo_venta: {
        // 'unidad' | 'cantidad' | 'ambos'
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      precio_por_cantidad: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      categoria: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
    },
    {
      tableName: "productos",
      timestamps: false,
    }
  );
};
