const { hashPassword } = require('../utils/passwords');

function addDays(baseDate, days) {
  return new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

function seedDatabase(db) {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;

  if (userCount > 0) {
    return;
  }

  const organizerResult = db
    .prepare(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES (?, ?, ?, ?)
      `,
    )
    .run(
      'Demo Organizer',
      'organizer@example.com',
      hashPassword('Organizer123!'),
      'organizer',
    );

  db.prepare(
    `
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, ?)
    `,
  ).run(
    'Demo Attendee',
    'attendee@example.com',
    hashPassword('Attendee123!'),
    'attendee',
  );

  const organizerId = Number(organizerResult.lastInsertRowid);
  const now = new Date();
  const insertEvent = db.prepare(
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
  );

  const demoEvents = [
    {
      title: 'Full Stack Career Lab',
      description:
        'A practical workshop on portfolio strategy, mock interviews, and backend system design.',
      location: 'Karachi Tech Hub',
      startsAt: addDays(now, 7),
      endsAt: addDays(now, 7.125),
      capacity: 40,
    },
    {
      title: 'API Design Roundtable',
      description:
        'A session for engineers to review REST patterns, validation flows, and auth strategies.',
      location: 'Online',
      startsAt: addDays(now, 10),
      endsAt: addDays(now, 10.083),
      capacity: 80,
    },
    {
      title: 'Community Product Showcase',
      description:
        'A public demo day for startup teams to present products and gather early user feedback.',
      location: 'Lahore Innovation Center',
      startsAt: addDays(now, 15),
      endsAt: addDays(now, 15.166),
      capacity: 120,
    },
  ];

  for (const event of demoEvents) {
    const timestamp = new Date().toISOString();
    insertEvent.run(
      event.title,
      event.description,
      event.location,
      event.startsAt,
      event.endsAt,
      event.capacity,
      organizerId,
      timestamp,
      timestamp,
    );
  }
}

module.exports = {
  seedDatabase,
};
