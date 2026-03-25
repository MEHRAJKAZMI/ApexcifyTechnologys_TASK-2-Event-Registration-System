const express = require('express');

const {
  authenticateUser,
  createSession,
  createUser,
  deleteSession,
} = require('../services/usersService');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/register', (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const user = createUser(db, req.body);
    const token = createSession(db, user.id);

    res.status(201).json({ user, token });
  } catch (error) {
    next(error);
  }
});

router.post('/login', (req, res, next) => {
  try {
    const db = req.app.locals.db;
    const user = authenticateUser(db, req.body);
    const token = createSession(db, user.id);

    res.json({ user, token });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', requireAuth, (req, res, next) => {
  try {
    deleteSession(req.app.locals.db, req.authToken);
    res.json({ message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
