const { Usuario } = require("../models");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

exports.register = async (req, res, next) => {
  try {
    const { nombre_usuario, contrasena } = req.body;

    if (!nombre_usuario || !contrasena) {
      return res.status(400).json({ error: "Faltan datos" });
    }

    const hash = await bcrypt.hash(contrasena, 10);

    const user = await Usuario.create({
      nombre_usuario,
      contrasena: hash,
    });

    res.status(201).json({ mensaje: "Usuario creado", id: user.id });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(400).json({ error: "El usuario ya existe" });
    }
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { nombre_usuario, contrasena } = req.body;

    const user = await Usuario.findOne({ where: { nombre_usuario } });
    if (!user) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const valid = await bcrypt.compare(contrasena, user.contrasena);
    if (!valid) {
      return res.status(401).json({ error: "Contraseña incorrecta" });
    }

    const token = jwt.sign(
      { id: user.id, nombre: user.nombre_usuario, rol: user.rol },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    res.json({ 
      mensaje: "Login correcto", 
      token, 
      usuario: user.nombre_usuario,
      rol: user.rol 
    });
  } catch (error) {
    next(error);
  }
};
