const { Producto, Venta, DetalleVenta, Usuario, sequelize } = require("../models");
const { Op } = require("sequelize"); // Importamos el operador Op de Sequelize

exports.getHistorial = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, fechaInicio, fechaFin } = req.query; // Obtenemos los nuevos parámetros de fecha
    const offset = (page - 1) * limit;

    let whereClause = {};
    if (fechaInicio && fechaFin) {
      // Para cubrir todo el día, la fecha de fin debe incluir hasta el último milisegundo
      whereClause.fecha = {
        [Op.gte]: new Date(fechaInicio + 'T00:00:00.000Z'), // Inicio del día
        [Op.lte]: new Date(fechaFin + 'T23:59:59.999Z')    // Fin del día
      };
    } else if (fechaInicio) {
      whereClause.fecha = { [Op.gte]: new Date(fechaInicio + 'T00:00:00.000Z') };
    } else if (fechaFin) {
      whereClause.fecha = { [Op.lte]: new Date(fechaFin + 'T23:59:59.999Z') };
    }

    const { count, rows } = await Venta.findAndCountAll({
      include: [
        { 
          model: Usuario, 
          attributes: ["nombre_usuario"] 
        },
        { 
          model: DetalleVenta,
          attributes: ["cantidad", "precio_unitario"],
          include: [{ model: Producto, attributes: ["nombre_producto"] }]
        }
      ],
      where: whereClause, // Aplicamos la cláusula WHERE
      order: [["fecha", "DESC"]],
      limit: parseInt(limit),
      offset: parseInt(offset),
      distinct: true, // Evita conteos duplicados por los joins
    });

    res.json({
      total: count,
      ventas: rows,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page)
    });
  } catch (error) {
    next(error);
  }
};

exports.finalizarVenta = async (req, res, next) => {
  const transaction = await sequelize.transaction();

  try {
    const { carrito, total, metodo_pago } = req.body;
    const id_usuario = req.usuario.id;

    if (!carrito || !Array.isArray(carrito) || carrito.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ error: "Carrito vacío" });
    }

    const venta = await Venta.create(
      { id_usuario, total, metodo_pago: metodo_pago || 'otro' },
      { transaction }
    );

    for (const item of carrito) {
      const producto = await Producto.findByPk(item.id, { transaction, lock: true });
      if (!producto) {
        await transaction.rollback();
        return res.status(404).json({ error: `Producto con id ${item.id} no encontrado` });
      }

      // El stock no debe impedir la venta.
      // Siempre registramos la venta y actualizamos el inventario, incluso si queda negativo.
      await producto.decrement({ cantidad: item.cantidad }, { transaction });

      await DetalleVenta.create(
        {
          id_venta: venta.id,
          id_producto: producto.id,
          cantidad: item.cantidad,
          precio_unitario: item.precio,
        },
        { transaction }
      );
    }

    await transaction.commit();
    res.json({ mensaje: "Venta completada con éxito", id_venta: venta.id });
  } catch (error) {
    await transaction.rollback();
    next(error);
  }
};
