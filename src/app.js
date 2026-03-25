const express = require('express');
const path = require('node:path');

const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const { errorHandler } = require('./middleware/errorHandler');
const { createHttpError } = require('./utils/httpErrors');

function createApp({ db }) {
  const app = express();
  app.locals.db = db;

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/registrations', registrationRoutes);

  app.use((_req, _res, next) => {
    next(createHttpError(404, 'Route not found.'));
  });

  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
