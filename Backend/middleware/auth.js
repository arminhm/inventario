const jwt = require("jsonwebtoken");

const verificarToken = (req, res, next) => {
  const authHeader = req.headers["authorization"] || req.headers["Authorization"];
  const token = authHeader?.split(" ")[1];

  // Debug: mostrar encabezado de autorización (no imprime el token en producción)
  console.debug("[auth] authorization header:", authHeader ? "present" : "missing");

  if (!token) {
    console.warn("[auth] Token no proporcionado");
    return res.status(403).json({ error: "Token no proporcionado" });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      console.warn("[auth] Error verificando token:", err && err.message);
      return res.status(401).json({ error: "Token inválido" });
    }

    req.usuario = decoded;
    console.debug("[auth] token verificado, usuario id:", decoded && decoded.id);
    next();
  });
};

module.exports = { verificarToken };
