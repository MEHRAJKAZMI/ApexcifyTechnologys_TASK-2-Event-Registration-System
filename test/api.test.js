const assert = require('node:assert/strict');

const { createApp } = require('../src/app');
const { createDatabase } = require('../src/db');

async function startTestServer() {
  const db = createDatabase({ filename: ':memory:', seedDemoData: true });
  const app = createApp({ db });
  const server = app.listen(0);

  await new Promise((resolve) => {
    server.once('listening', resolve);
  });

  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(path, options = {}) {
    const headers = {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.headers || {}),
    };

    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
    });

    const text = await response.text();
    const contentType = response.headers.get('content-type') || '';
    const body = text
      ? contentType.includes('application/json')
        ? JSON.parse(text)
        : text
      : null;

    return { response, body };
  }

  return {
    request,
    async close() {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      db.close();
    },
  };
}

async function testAttendeeRegistrationFlow() {
  const harness = await startTestServer();

  try {
    const login = await harness.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'attendee@example.com',
        password: 'Attendee123!',
      }),
    });

    assert.equal(login.response.status, 200);
    assert.equal(login.body.user.role, 'attendee');

    const events = await harness.request('/api/events');
    assert.equal(events.response.status, 200);
    assert.ok(events.body.events.length >= 1);

    const registration = await harness.request(
      `/api/events/${events.body.events[0].id}/register`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${login.body.token}`,
        },
        body: JSON.stringify({
          notes: 'Looking forward to it.',
        }),
      },
    );

    assert.equal(registration.response.status, 201);
    assert.equal(registration.body.registration.status, 'registered');

    const registrations = await harness.request('/api/registrations', {
      headers: {
        authorization: `Bearer ${login.body.token}`,
      },
    });

    assert.equal(registrations.response.status, 200);
    assert.equal(registrations.body.registrations.length, 1);

    const cancellation = await harness.request(
      `/api/registrations/${registration.body.registration.id}`,
      {
        method: 'DELETE',
        headers: {
          authorization: `Bearer ${login.body.token}`,
        },
      },
    );

    assert.equal(cancellation.response.status, 200);
    assert.equal(cancellation.body.registration.status, 'cancelled');
  } finally {
    await harness.close();
  }
}

async function testOrganizerAuthorization() {
  const harness = await startTestServer();

  try {
    const organizerLogin = await harness.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'organizer@example.com',
        password: 'Organizer123!',
      }),
    });

    const attendeeLogin = await harness.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'attendee@example.com',
        password: 'Attendee123!',
      }),
    });

    const eventPayload = {
      title: 'Backend Deep Dive',
      description: 'An advanced session on event-driven APIs and scaling patterns.',
      location: 'Islamabad',
      startsAt: '2026-05-01T10:00:00.000Z',
      endsAt: '2026-05-01T13:00:00.000Z',
      capacity: 55,
    };

    const organizerCreate = await harness.request('/api/events', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${organizerLogin.body.token}`,
      },
      body: JSON.stringify(eventPayload),
    });

    assert.equal(organizerCreate.response.status, 201);
    assert.equal(organizerCreate.body.event.title, eventPayload.title);

    const attendeeCreate = await harness.request('/api/events', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${attendeeLogin.body.token}`,
      },
      body: JSON.stringify(eventPayload),
    });

    assert.equal(attendeeCreate.response.status, 403);
  } finally {
    await harness.close();
  }
}

async function testSignupAndProfile() {
  const harness = await startTestServer();

  try {
    const signup = await harness.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Areeba',
        email: 'areeba@example.com',
        password: 'StrongPass123',
      }),
    });

    assert.equal(signup.response.status, 201);
    assert.equal(signup.body.user.email, 'areeba@example.com');

    const me = await harness.request('/api/auth/me', {
      headers: {
        authorization: `Bearer ${signup.body.token}`,
      },
    });

    assert.equal(me.response.status, 200);
    assert.equal(me.body.user.name, 'Areeba');
  } finally {
    await harness.close();
  }
}

async function testHomepageLoads() {
  const harness = await startTestServer();

  try {
    const homepage = await harness.request('/');

    assert.equal(homepage.response.status, 200);
    assert.match(String(homepage.body), /Event Registration Studio/);
  } finally {
    await harness.close();
  }
}

async function run() {
  const cases = [
    [
      'attendee can register for an event and then cancel the registration',
      testAttendeeRegistrationFlow,
    ],
    [
      'organizer can create an event and attendee access is rejected',
      testOrganizerAuthorization,
    ],
    ['new users can sign up and fetch their profile', testSignupAndProfile],
    ['homepage loads from the same Express server', testHomepageLoads],
  ];

  for (const [name, fn] of cases) {
    await fn();
    console.log(`PASS ${name}`);
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
