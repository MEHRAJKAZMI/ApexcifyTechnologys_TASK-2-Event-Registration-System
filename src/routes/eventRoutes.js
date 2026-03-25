const express = require('express');

const { requireAuth, requireOrganizer } = require('../middleware/auth');
const {
  createEvent,
  getEventById,
  listEvents,
  updateEvent,
} = require('../services/eventsService');
const { createRegistration } = require('../services/registrationsService');
const { createHttpError } = require('../utils/httpErrors');

const router = express.Router();

router.get('/', (req, res, next) => {
  try {
    const events = listEvents(req.app.locals.db);
    res.json({ events });
  } catch (error) {
    next(error);
  }
});

router.get('/:eventId', (req, res, next) => {
  try {
    const eventId = Number(req.params.eventId);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      throw createHttpError(400, 'A valid event id is required.');
    }

    const event = getEventById(req.app.locals.db, eventId);

    if (!event) {
      throw createHttpError(404, 'Event not found.');
    }

    res.json({ event });
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, requireOrganizer, (req, res, next) => {
  try {
    const event = createEvent(req.app.locals.db, req.body, req.user);
    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
});

router.patch('/:eventId', requireAuth, requireOrganizer, (req, res, next) => {
  try {
    const eventId = Number(req.params.eventId);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      throw createHttpError(400, 'A valid event id is required.');
    }

    const event = updateEvent(req.app.locals.db, eventId, req.body, req.user);
    res.json({ event });
  } catch (error) {
    next(error);
  }
});

router.post('/:eventId/register', requireAuth, (req, res, next) => {
  try {
    const eventId = Number(req.params.eventId);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      throw createHttpError(400, 'A valid event id is required.');
    }

    const registration = createRegistration(req.app.locals.db, {
      userId: req.user.id,
      eventId,
      notes: req.body?.notes,
    });

    res.status(201).json({ registration });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
