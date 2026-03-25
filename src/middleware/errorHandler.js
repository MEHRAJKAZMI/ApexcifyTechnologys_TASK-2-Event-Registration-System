function errorHandler(err, _req, res, _next) {
  const isBodyParseError =
    err instanceof SyntaxError &&
    Object.prototype.hasOwnProperty.call(err, 'body');

  const status = isBodyParseError ? 400 : err.status || 500;
  const message = isBodyParseError
    ? 'Malformed JSON body.'
    : err.message || 'Internal server error.';

  if (status >= 500) {
    console.error(err);
  }

  const payload = { error: message };

  if (err.details) {
    payload.details = err.details;
  }

  res.status(status).json(payload);
}

module.exports = {
  errorHandler,
};
