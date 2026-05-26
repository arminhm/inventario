const express = require("express");
const {
  getByCodigo,
  createProducto,
  listProductos,
  searchProductos,
  updateProducto,
  addPurchase,
  purchaseHistory,
  listCategories,
  bulkUpdateCategory,
} = require("../controllers/productosController");

const router = express.Router();

router.get("/productos", listProductos);
router.get("/productos/categorias", listCategories);
router.get("/productos/buscar/:nombre", searchProductos);
router.get("/productos/codigo/:codigo", getByCodigo);
router.get("/productos/:id/compras", purchaseHistory);
router.post("/productos", createProducto);
router.put("/productos/:id", updateProducto);
router.put("/productos/bulk/categoria", bulkUpdateCategory);
router.post("/productos/:id/compras", addPurchase);

module.exports = router;
