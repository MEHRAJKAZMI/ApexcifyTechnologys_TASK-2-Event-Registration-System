const { getEventById } = require('./eventsService');
const { createHttpError } = require('../utils/httpErrors');

const REGISTRATION_SELECT = `
  SELECT
    r.id,
    r.user_id,
    r.event_id,
    r.notes,
    r.status,
    r.registered_at,
    r.cancelled_at,
    e.title AS event_title,
    e.location AS event_location,
    e.starts_at AS event_starts_at,
    e.ends_at AS event_ends_at,
    u.name AS organizer_name
  FROM registrations r
  JOIN events e ON e.id = r.event_id
  JOIN users u ON u.id = e.organizer_id
`;

function mapRegistration(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    status: row.status,
    notes: row.notes,
    registeredAt: row.registered_at,
    cancelledAt: row.cancelled_at,
    event: {
      id: row.event_id,
      title: row.event_title,
      location: row.event_location,
      startsAt: row.event_starts_at,
      endsAt: row.event_ends_at,
      organizerName: row.organizer_name,
    },
  };
}

function listRegistrationsForUser(db, userId) {
  const rows = db
    .prepare(
      `
        ${REGISTRATION_SELECT}
        WHERE r.user_id = ?
        ORDER BY r.registered_at DESC
      `,
    )
    .all(userId);

  return rows.map(mapRegistration);
}

function getRegistrationById(db, registrationId) {
  const row = db
    .prepare(
      `
        ${REGISTRATION_SELECT}
        WHERE r.id = ?
      `,
    )
    .get(registrationId);

  return mapRegistration(row);
}

function createRegistration(db, { userId, eventId, notes }) {
  const event = getEventById(db, eventId);

  if (!event) {
    throw createHttpError(404, 'Event not found.');
  }

  const existingRegistration = db
    .prepare(
      `
        SELECT id
        FROM registrations
        WHERE user_id = ? AND event_id = ? AND status = 'registered'
      `,
    )
    .get(userId, eventId);

  if (existingRegistration) {
    throw createHttpError(409, 'You are already registered for this event.');
  }

  if (event.seatsRemaining <= 0) {
    throw createHttpError(409, 'This event is already full.');
  }

  const result = db
    .prepare(
      `
        INSERT INTO registrations (user_id, event_id, notes, status)
        VALUES (?, ?, ?, 'registered')
      `,
    )
    .run(userId, eventId, String(notes || '').trim() || null);

  return getRegistrationById(db, Number(result.lastInsertRowid));
}

function cancelRegistration(db, { registrationId, userId }) {
  const registration = db
    .prepare(
      `
        SELECT id, user_id, status
        FROM registrations
        WHERE id = ?
      `,
    )
    .get(registrationId);

  if (!registration) {
    throw createHttpError(404, 'Registration not found.');
  }

  if (registration.user_id !== userId) {
    throw createHttpError(403, 'You can only cancel your own registrations.');
  }

  if (registration.status === 'cancelled') {
    throw createHttpError(409, 'This registration has already been cancelled.');
  }

  db.prepare(
    `
      UPDATE registrations
      SET status = 'cancelled', cancelled_at = ?
      WHERE id = ?
    `,
  ).run(new Date().toISOString(), registrationId);

  return getRegistrationById(db, registrationId);
}

module.exports = {
  cancelRegistration,
  createRegistration,
  listRegistrationsForUser,
};
