module.exports = (sequelize, DataTypes) => {
  return sequelize.define(
    "Usuario",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      nombre_usuario: {
        type: DataTypes.STRING(100),
        unique: true,
        allowNull: false,
      },
      contrasena: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      rol: {
        type: DataTypes.TINYINT,
        allowNull: false,
        defaultValue: 1,
      },
      fecha_creacion: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      tableName: "usuarios",
      timestamps: false,
    }
  );
};
