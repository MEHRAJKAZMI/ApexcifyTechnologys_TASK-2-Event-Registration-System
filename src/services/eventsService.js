const { createHttpError } = require('../utils/httpErrors');

function validateEventInput(payload = {}) {
  const title = String(payload.title || '').trim();
  const description = String(payload.description || '').trim();
  const location = String(payload.location || '').trim();
  const startsAt = String(payload.startsAt || '').trim();
  const endsAt = String(payload.endsAt || '').trim();
  const capacity = Number(payload.capacity);

  if (!title) {
    throw createHttpError(400, 'Event title is required.');
  }

  if (!description) {
    throw createHttpError(400, 'Event description is required.');
  }

  if (!location) {
    throw createHttpError(400, 'Event location is required.');
  }

  if (Number.isNaN(Date.parse(startsAt)) || Number.isNaN(Date.parse(endsAt))) {
    throw createHttpError(400, 'startsAt and endsAt must be valid ISO date strings.');
  }

  if (new Date(endsAt) <= new Date(startsAt)) {
    throw createHttpError(400, 'endsAt must be later than startsAt.');
  }

  if (!Number.isInteger(capacity) || capacity <= 0) {
    throw createHttpError(400, 'Capacity must be a positive integer.');
  }

  return {
    title,
    description,
    location,
    startsAt,
    endsAt,
    capacity,
  };
}

function mapEvent(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    registrationCount: row.registration_count,
    seatsRemaining: Math.max(0, row.capacity - row.registration_count),
    organizer: {
      id: row.organizer_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const EVENT_SELECT = `
  SELECT
    e.id,
    e.title,
    e.description,
    e.location,
    e.starts_at,
    e.ends_at,
    e.capacity,
    e.organizer_id,
    e.created_at,
    e.updated_at,
    u.name AS organizer_name,
    u.email AS organizer_email,
    COUNT(r.id) AS registration_count
  FROM events e
  JOIN users u ON u.id = e.organizer_id
  LEFT JOIN registrations r ON r.event_id = e.id AND r.status = 'registered'
`;

function listEvents(db) {
  const rows = db
    .prepare(
      `
        ${EVENT_SELECT}
        GROUP BY e.id
        ORDER BY e.starts_at ASC
      `,
    )
    .all();

  return rows.map(mapEvent);
}

function getEventById(db, eventId) {
  const row = db
    .prepare(
      `
        ${EVENT_SELECT}
        WHERE e.id = ?
        GROUP BY e.id
      `,
    )
    .get(eventId);

  return mapEvent(row);
}

function assertOrganizer(user) {
  if (!user || user.role !== 'organizer') {
    throw createHttpError(403, 'Organizer access is required for this action.');
  }
}

function createEvent(db, payload, organizer) {
  assertOrganizer(organizer);

  const event = validateEventInput(payload);
  const timestamp = new Date().toISOString();
  const result = db
    .prepare(
      `
        INSERT INTO events (
          title,
          description,
          location,
          starts_at,
          ends_at,
          capacity,
          organizer_id,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
    )
    .run(
      event.title,
      event.description,
      event.location,
      event.startsAt,
      event.endsAt,
      event.capacity,
      organizer.id,
      timestamp,
      timestamp,
    );

  return getEventById(db, Number(result.lastInsertRowid));
}

function updateEvent(db, eventId, payload, user) {
  assertOrganizer(user);

  const currentEvent = getEventById(db, eventId);

  if (!currentEvent) {
    throw createHttpError(404, 'Event not found.');
  }

  if (currentEvent.organizer.id !== user.id) {
    throw createHttpError(403, 'You can only update events that you organize.');
  }

  const event = validateEventInput(payload);
  const activeRegistrations = db
    .prepare(
      `
        SELECT COUNT(*) AS count
        FROM registrations
        WHERE event_id = ? AND status = 'registered'
      `,
    )
    .get(eventId).count;

  if (event.capacity < activeRegistrations) {
    throw createHttpError(
      400,
      'Capacity cannot be lower than the number of active registrations.',
    );
  }

  db.prepare(
    `
      UPDATE events
      SET
        title = ?,
        description = ?,
        location = ?,
        starts_at = ?,
        ends_at = ?,
        capacity = ?,
        updated_at = ?
      WHERE id = ?
    `,
  ).run(
    event.title,
    event.description,
    event.location,
    event.startsAt,
    event.endsAt,
    event.capacity,
    new Date().toISOString(),
    eventId,
  );

  return getEventById(db, eventId);
}

module.exports = {
  createEvent,
  getEventById,
  listEvents,
  updateEvent,
};
