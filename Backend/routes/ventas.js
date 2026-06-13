const express = require("express");
const { verificarToken } = require("../middleware/auth");
const { finalizarVenta, getHistorial, getVentasDetalladas } = require("../controllers/ventasController");
const router = express.Router();

router.get("/ventas", verificarToken, getHistorial);
router.post("/finalizar-venta", verificarToken, finalizarVenta);
router.get("/reporte-detallado", verificarToken, getVentasDetalladas);

module.exports = router;
