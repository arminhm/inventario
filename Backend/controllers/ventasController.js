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

    // Intento robusto de obtener el ID del usuario desde diferentes posibles ubicaciones del middleware
    const userSession = req.usuario || req.user || req.auth;
    
    let id_usuario = null;
    if (userSession) {
      // Extraemos el id si es objeto, o lo usamos directamente si es un valor
      id_usuario = typeof userSession === 'object' 
        ? (userSession.id || userSession.userId || userSession.sub) 
        : userSession;
    }

    if (!id_usuario) {
      console.error("❌ Error 401: No se detectó usuario.", {
        headersAuth: req.headers && (req.headers.authorization || req.headers.Authorization),
        req_usuario: req.usuario,
        req_user: req.user,
        req_auth: req.auth,
      });
      await transaction.rollback();
      return res.status(401).json({ error: "Sesión no válida o usuario no identificado" });
    }

    if (!carrito || !Array.isArray(carrito) || carrito.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ error: "Carrito vacío" });
    }

    const venta = await Venta.create(
      {
        id_usuario: Number(id_usuario),
        total: Number(total),
        metodo_pago: metodo_pago || 'efectivo'
      },
      { transaction }
    );

    for (const item of carrito) {
      // Buscamos el producto asegurando que el ID sea numérico (item.id o item.id_producto)
      const productoId = Number(item.id || item.id_producto);
      const producto = await Producto.findByPk(productoId, { transaction });

      if (!producto) {
        throw new Error(`Producto ${productoId} no existe`);
      }

      const cantidadVenta = Number(item.cantidad);
      
      // Actualizamos el stock (Sequelize restará el valor automáticamente)
      await producto.decrement('cantidad', { 
        by: cantidadVenta, 
        transaction 
      });

      await DetalleVenta.create(
        {
          id_venta: venta.id,
          id_producto: Number(producto.id),
          cantidad: cantidadVenta,
          precio_unitario: Number(item.precio),
        },
        { transaction }
      );
    }

    await transaction.commit();
    res.json({ mensaje: "Venta completada con éxito", id_venta: venta.id });
  } catch (error) {
    await transaction.rollback();
    console.error("DETALLE ERROR VENTA:", error); // Esto te dirá exactamente qué falló en tu terminal
    next(error);
  }
};
