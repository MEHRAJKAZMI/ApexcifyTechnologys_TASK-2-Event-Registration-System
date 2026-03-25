const express = require('express');

const { requireAuth } = require('../middleware/auth');
const {
  cancelRegistration,
  listRegistrationsForUser,
} = require('../services/registrationsService');
const { createHttpError } = require('../utils/httpErrors');

const router = express.Router();

router.use(requireAuth);

router.get('/', (req, res, next) => {
  try {
    const registrations = listRegistrationsForUser(req.app.locals.db, req.user.id);
    res.json({ registrations });
  } catch (error) {
    next(error);
  }
});

router.delete('/:registrationId', (req, res, next) => {
  try {
    const registrationId = Number(req.params.registrationId);

    if (!Number.isInteger(registrationId) || registrationId <= 0) {
      throw createHttpError(400, 'A valid registration id is required.');
    }

    const registration = cancelRegistration(req.app.locals.db, {
      registrationId,
      userId: req.user.id,
    });

    res.json({ registration });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
