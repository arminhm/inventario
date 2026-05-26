const { Sequelize, DataTypes } = require("sequelize");
const UsuarioModel = require("./Usuario");
const ProductoModel = require("./Producto");
const VentaModel = require("./Venta");
const DetalleVentaModel = require("./DetalleVenta");
const CompraModel = require("./Compra");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    dialect: "mysql",
    logging: false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      underscored: true,
      timestamps: false,
    },
  }
);

const Usuario = UsuarioModel(sequelize, DataTypes);
const Producto = ProductoModel(sequelize, DataTypes);
const Venta = VentaModel(sequelize, DataTypes);
const DetalleVenta = DetalleVentaModel(sequelize, DataTypes);
const Compra = CompraModel(sequelize, DataTypes);

Usuario.hasMany(Venta, { foreignKey: "id_usuario" });
Venta.belongsTo(Usuario, { foreignKey: "id_usuario" });

Producto.hasMany(DetalleVenta, { foreignKey: "id_producto" });
DetalleVenta.belongsTo(Producto, { foreignKey: "id_producto" });

Venta.hasMany(DetalleVenta, { foreignKey: "id_venta" });
DetalleVenta.belongsTo(Venta, { foreignKey: "id_venta" });

Producto.hasMany(Compra, { foreignKey: "id_producto" });
Compra.belongsTo(Producto, { foreignKey: "id_producto" });

async function initDatabase() {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
}

module.exports = {
  sequelize,
  Usuario,
  Producto,
  Venta,
  DetalleVenta,
  Compra,
  initDatabase,
};
