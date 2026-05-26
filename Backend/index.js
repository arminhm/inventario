require("dotenv").config();
const { app } = require("./app");
const { initDatabase } = require("./models");

const port = Number(process.env.PORT || 3001);

const validateEnv = () => {
  const required = ["DB_HOST", "DB_USER", "DB_PASS", "DB_NAME"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Faltan variables de entorno requeridas: ${missing.join(", ")}`);
  }
};

try {
  validateEnv();
} catch (err) {
  console.error("❌ Configuración incompleta:", err.message);
  process.exit(1);
}

initDatabase()
  .then(() => {
    console.log("✅ Conectado a MySQL con Sequelize");
    app.listen(port, () => {
      console.log(`🚀 http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error("❌ Error inicializando la base de datos:", err);
    process.exit(1);
  });