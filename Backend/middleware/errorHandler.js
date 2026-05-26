function errorHandler(err, req, res, next) {
  console.error(err);
  if (res.headersSent) {
    return next(err);
  }

  const status = err.status || 500;
  const message = err.message || "Ha ocurrido un error en el servidor";

  res.status(status).json({ error: message });
}

module.exports = { errorHandler };
