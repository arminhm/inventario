const { Producto, Compra } = require("../models");
const { Op } = require("sequelize");

exports.getByCodigo = async (req, res, next) => {
  try {
    const producto = await Producto.findOne({ where: { codigo: req.params.codigo } });
    if (!producto) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }
    res.json(producto);
  } catch (error) {
    next(error);
  }
};

exports.createProducto = async (req, res, next) => {
  const transaction = await Producto.sequelize.transaction();
  try {
    const {
      codigo,
      nombre_producto,
      precio,
      cantidad,
      precio_compra,
      lugar_compra,
      fecha_compra,
      es_sin_codigo,
      modo_venta,
      precio_por_cantidad,
      categoria,
    } = req.body;

    if (!nombre_producto) {
      await transaction.rollback();
      return res.status(400).json({ error: "Falta nombre del producto" });
    }

    // Validar precio de compra y lugar de compra (Obligatorios según nueva regla)
    if (!precio_compra || Number(precio_compra) <= 0) {
      await transaction.rollback();
      return res.status(400).json({ error: "El precio de compra es obligatorio y debe ser mayor a 0" });
    }
    if (!lugar_compra || !lugar_compra.trim()) {
      await transaction.rollback();
      return res.status(400).json({ error: "El lugar de compra es obligatorio" });
    }

    // Validar según modo_venta: si es 'unidad' el precio por unidad es obligatorio
    if (modo_venta === "unidad" && (!precio || Number(precio) <= 0)) {
      await transaction.rollback();
      return res.status(400).json({ error: "Precio por unidad es obligatorio para modo 'unidad'" });
    }

    const fechaCompraFinal = fecha_compra || new Date().toISOString().split("T")[0];

    const producto = await Producto.create({
      codigo: codigo || null,
      nombre_producto,
      precio: precio ?? 0,
      cantidad: cantidad ?? 0,
      precio_compra: precio_compra,
      lugar_compra: lugar_compra,
      fecha_compra: fechaCompraFinal,
      es_sin_codigo: !!es_sin_codigo,
      modo_venta: modo_venta || null,
      precio_por_cantidad: precio_por_cantidad ?? null,
      categoria: categoria || null,
    }, { transaction });

    // 🆕 Registrar la compra inicial en el historial de forma automática
    await Compra.create({
      id_producto: producto.id,
      precio_compra: parseFloat(precio_compra),
      lugar_compra: lugar_compra.trim(),
      fecha_compra: fechaCompraFinal,
      cantidad: Number(cantidad) || 0
    }, { transaction });

    await transaction.commit();
    res.status(201).json(producto);
  } catch (error) {
    await transaction.rollback();
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(400).json({ error: "El código de producto ya existe" });
    }
    next(error);
  }
};

exports.listCategories = async (req, res, next) => {
  try {
    const categorias = await Producto.findAll({
      attributes: [[Producto.sequelize.fn('DISTINCT', Producto.sequelize.col('categoria')), 'categoria']],
      where: { categoria: { [Op.ne]: null } }
    });
    res.json(categorias.map(c => c.categoria));
  } catch (error) {
    next(error);
  }
};

exports.listProductos = async (req, res, next) => {
  try {
    const productos = await Producto.findAll({ order: [["nombre_producto", "ASC"]] });
    res.json(productos);
  } catch (error) {
    next(error);
  }
};

exports.searchProductos = async (req, res, next) => {
  try {
    const nombre = req.params.nombre;
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : null;
    const where = {
      [Op.or]: [
        {
          nombre_producto: {
            [Op.like]: `%${nombre}%`,
          },
        },
        {
          codigo: {
            [Op.like]: `%${nombre}%`,
          },
        },
      ],
    };

    const findOptions = { where, order: [["nombre_producto", "ASC"]] };
    if (limit && Number.isFinite(limit) && limit > 0) findOptions.limit = limit;

    const productos = await Producto.findAll(findOptions);
    res.json(productos);
  } catch (error) {
    next(error);
  }
};

exports.updateProducto = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = {};
    const fields = [
      "nombre_producto",
      "precio",
      "cantidad",
      "precio_compra",
      "lugar_compra",
      "fecha_compra",
      "es_sin_codigo",
      "modo_venta",
      "precio_por_cantidad",
      "categoria",
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No hay campos para actualizar" });
    }

    const [updatedRows] = await Producto.update(updates, { where: { id } });
    if (updatedRows === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    const producto = await Producto.findByPk(id);
    res.json(producto);
  } catch (error) {
    next(error);
  }
};

exports.bulkUpdateCategory = async (req, res, next) => {
  try {
    const { ids, categoria } = req.body; // ids: [1, 2, 3], categoria: "Frutos Secos"
    
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "No se proporcionaron IDs de productos" });
    }

    await Producto.update(
      { categoria: categoria || null },
      { where: { id: ids } }
    );

    res.json({ mensaje: "Categoría actualizada correctamente" });
  } catch (error) {
    next(error);
  }
};

exports.addPurchase = async (req, res, next) => {
  const transaction = await Producto.sequelize.transaction();
  try {
    const { id } = req.params;
    const { cantidad, precio_compra, lugar_compra, fecha_compra } = req.body;

    if (!cantidad || cantidad <= 0 || !precio_compra || precio_compra <= 0) {
      await transaction.rollback();
      return res.status(400).json({ error: "Cantidad y precio de compra válidos son obligatorios" });
    }

    const producto = await Producto.findByPk(id, { transaction, lock: true });
    if (!producto) {
      await transaction.rollback();
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    const fechaCompra = fecha_compra || new Date().toISOString().split("T")[0];

    producto.cantidad += Number(cantidad);
    producto.precio_compra = precio_compra;
    producto.lugar_compra = lugar_compra || null;
    producto.fecha_compra = fechaCompra;

    await producto.save({ transaction });

    await Compra.create(
      {
        id_producto: producto.id,
        precio_compra,
        lugar_compra: lugar_compra || null,
        fecha_compra: fechaCompra,
        cantidad,
      },
      { transaction }
    );

    await transaction.commit();
    res.json({ mensaje: "Compra registrada y stock actualizado" });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};

exports.purchaseHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const compras = await Compra.findAll({
      where: { id_producto: id },
      order: [["fecha_compra", "DESC"], ["fecha_registro", "DESC"]],
    });
    res.json(compras);
  } catch (error) {
    next(error);
  }
};
