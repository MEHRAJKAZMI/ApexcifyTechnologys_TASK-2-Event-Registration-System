# Event Registration System API

An Express.js backend for managing events and user registrations, backed by SQLite through Node's built-in `node:sqlite` module.

## Features

- Built-in browser UI served from the same Express app.
- Public event listing and event detail endpoints.
- User sign-up, login, logout, and profile lookup with Bearer token auth.
- Event registrations linked to both users and events.
- Registration management so users can view and cancel their own registrations.
- Organizer-only event creation and updates.
- Automatic schema creation plus demo seed data for quick review.

## Stack

- Node.js 22+
- Express 5
- SQLite via `node:sqlite`

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Start the API:

```bash
npm start
```

3. The server will run on `http://localhost:3000` by default.
4. Open `http://localhost:3000` in your browser to use the UI.

## Environment Variables

- `PORT`: API port, defaults to `3000`.
- `DB_PATH`: SQLite database file path, defaults to `data/event-registration.sqlite`.

## Demo Accounts

These are inserted automatically the first time the database is created:

- Organizer: `organizer@example.com` / `Organizer123!`
- Attendee: `attendee@example.com` / `Attendee123!`

## API Endpoints

### Health

- `GET /api/health`

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Example sign-up payload:

```json
{
  "name": "Areeba",
  "email": "areeba@example.com",
  "password": "StrongPass123",
  "role": "attendee"
}
```

`role` is optional and defaults to `attendee`. For this demo project, `organizer` is also accepted so organizer flows can be tested without a separate admin panel.

### Events

- `GET /api/events`
- `GET /api/events/:eventId`
- `POST /api/events` `Bearer token required, organizer only`
- `PATCH /api/events/:eventId` `Bearer token required, organizer only`
- `POST /api/events/:eventId/register` `Bearer token required`

Example event payload:

```json
{
  "title": "Backend Deep Dive",
  "description": "An advanced session on API scaling patterns.",
  "location": "Islamabad",
  "startsAt": "2026-05-01T10:00:00.000Z",
  "endsAt": "2026-05-01T13:00:00.000Z",
  "capacity": 55
}
```

### Registrations

- `GET /api/registrations` `Bearer token required`
- `DELETE /api/registrations/:registrationId` `Bearer token required`

## Running Tests

```bash
npm test
```

The tests cover sign-up/login, registration creation and cancellation, and organizer-only event creation.
