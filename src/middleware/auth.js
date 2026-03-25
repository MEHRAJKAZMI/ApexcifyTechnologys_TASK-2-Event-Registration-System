const { getUserFromToken } = require('../services/usersService');
const { createHttpError } = require('../utils/httpErrors');

function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    next(createHttpError(401, 'A Bearer token is required.'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const user = getUserFromToken(req.app.locals.db, token);

  if (!user) {
    next(createHttpError(401, 'Invalid or expired token.'));
    return;
  }

  req.authToken = token;
  req.user = user;
  next();
}

function requireOrganizer(req, _res, next) {
  if (!req.user || req.user.role !== 'organizer') {
    next(createHttpError(403, 'Organizer access is required.'));
    return;
  }

  next();
}

module.exports = {
  requireAuth,
  requireOrganizer,
};
