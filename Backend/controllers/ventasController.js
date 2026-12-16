const { Producto, Venta, DetalleVenta, Usuario, sequelize } = require("../models");
const { Op } = require("sequelize"); // Importamos el operador Op de Sequelize

exports.getVentasDetalladas = async (req, res, next) => {
  try {
    const { fechaInicio, fechaFin } = req.query;
    let whereVenta = {};

    // Filtro de fecha flexible para día, mes o año
    if (fechaInicio && fechaFin) {
      whereVenta.fecha = {
        [Op.gte]: new Date(fechaInicio + 'T00:00:00'),
        [Op.lte]: new Date(fechaFin + 'T23:59:59.999')
      };
    } else if (fechaInicio) {
      whereVenta.fecha = { [Op.gte]: new Date(fechaInicio + 'T00:00:00') };
    }

    const rows = await DetalleVenta.findAll({
      include: [
        { 
          model: Producto, 
          attributes: ["nombre_producto", "codigo", "precio_compra", "modo_venta"]
        },
        { 
          model: Venta, 
          attributes: ["fecha", "metodo_pago"],
          where: whereVenta 
        }
      ],
      order: [[Venta, 'fecha', 'DESC']]
    });

    // Aplanamos la respuesta para que el Frontend no tenga problemas de acceso
    const reportePlano = rows.map(row => {
      const item = row.toJSON();
      // Los logs muestran que Sequelize usa 'Ventum' como alias de la relación
      const ventaData = item.Ventum || item.Venta || item.venta || {};

      return {
        id: item.id,
        id_producto: item.id_producto,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        nombre_producto: item.Producto?.nombre_producto || 'Producto sin nombre',
        codigo: item.Producto?.codigo || 'S/C',
        precio_compra: item.Producto?.precio_compra ?? null,
        modo_venta: item.Producto?.modo_venta || null,
        fecha: ventaData.fecha,
        metodo_pago: ventaData.metodo_pago
      };
    });

    res.json(reportePlano);
  } catch (error) {
    next(error);
  }
};

exports.getHistorial = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, fechaInicio, fechaFin } = req.query; // Obtenemos los nuevos parámetros de fecha
    const offset = (page - 1) * limit;

    let whereClause = {};
    if (fechaInicio && fechaFin) {
      // Para cubrir todo el día con la hora local del usuario
      whereClause.fecha = {
        [Op.gte]: new Date(fechaInicio + 'T00:00:00'), // Inicio del día local
        [Op.lte]: new Date(fechaFin + 'T23:59:59.999')   // Fin del día local
      };
    } else if (fechaInicio) {
      whereClause.fecha = { [Op.gte]: new Date(fechaInicio + 'T00:00:00') };
    } else if (fechaFin) {
      whereClause.fecha = { [Op.lte]: new Date(fechaFin + 'T23:59:59.999') };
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
