const express = require("express");
const { verificarToken } = require("../middleware/auth");
const { 
  finalizarVenta, 
  getHistorial, 
  getVentasDetalladas 
} = require("../controllers/ventasController");

const router = express.Router();

// 🧾 Ruta para obtener el historial paginado (usada en la vista Historial)
router.get("/ventas", verificarToken, getHistorial);

// 🛒 Ruta para registrar una nueva venta (desde el Carrito)
router.post("/finalizar-venta", verificarToken, finalizarVenta);

// 📊 Ruta para el reporte atómico de BI (usada en Reporte BI y Dashboard)
router.get("/reporte-detallado", verificarToken, getVentasDetalladas);

module.exports = router;
