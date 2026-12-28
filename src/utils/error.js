class ErrorAplicacion extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.name = 'ErrorAplicacion';
    this.status = status;
  }
}

function responderError(err, res) {
  if (err instanceof ErrorAplicacion) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { ErrorAplicacion, responderError };