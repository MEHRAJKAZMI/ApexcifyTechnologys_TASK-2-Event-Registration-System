const { hashPassword, verifyPassword } = require('../utils/passwords');
const { issueToken } = require('../utils/tokens');
const { createHttpError } = require('../utils/httpErrors');

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function sanitizeUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

function validateUserInput({ name, email, password, role }) {
  if (!String(name || '').trim()) {
    throw createHttpError(400, 'Name is required.');
  }

  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw createHttpError(400, 'A valid email is required.');
  }

  if (String(password || '').length < 8) {
    throw createHttpError(400, 'Password must be at least 8 characters long.');
  }

  if (!['attendee', 'organizer'].includes(role)) {
    throw createHttpError(400, 'Role must be either attendee or organizer.');
  }
}

function findUserByEmail(db, email) {
  return db
    .prepare(
      `
        SELECT id, name, email, password_hash, role, created_at
        FROM users
        WHERE email = ?
      `,
    )
    .get(normalizeEmail(email));
}

function findUserById(db, userId) {
  return db
    .prepare(
      `
        SELECT id, name, email, role, created_at
        FROM users
        WHERE id = ?
      `,
    )
    .get(userId);
}

function createUser(db, payload = {}) {
  const role =
    payload.role == null || String(payload.role).trim() === ''
      ? 'attendee'
      : String(payload.role).trim().toLowerCase();
  const { name, email, password } = payload;

  validateUserInput({ name, email, password, role });

  if (findUserByEmail(db, email)) {
    throw createHttpError(409, 'A user with that email already exists.');
  }

  const result = db
    .prepare(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES (?, ?, ?, ?)
      `,
    )
    .run(
      String(name).trim(),
      normalizeEmail(email),
      hashPassword(password),
      role,
    );

  return sanitizeUser(findUserById(db, Number(result.lastInsertRowid)));
}

function authenticateUser(db, payload = {}) {
  const email = normalizeEmail(payload.email);
  const password = String(payload.password || '');

  if (!email || !password) {
    throw createHttpError(400, 'Email and password are required.');
  }

  const user = findUserByEmail(db, email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  return sanitizeUser(user);
}

function createSession(db, userId) {
  const token = issueToken();

  db.prepare(
    `
      INSERT INTO sessions (user_id, token)
      VALUES (?, ?)
    `,
  ).run(userId, token);

  return token;
}

function getUserFromToken(db, token) {
  const row = db
    .prepare(
      `
        SELECT u.id, u.name, u.email, u.role, u.created_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
      `,
    )
    .get(token);

  return sanitizeUser(row);
}

function deleteSession(db, token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

module.exports = {
  authenticateUser,
  createSession,
  createUser,
  deleteSession,
  getUserFromToken,
};
