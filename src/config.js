const path = require('node:path');

const PORT = Number(process.env.PORT || 3000);
const DB_PATH =
  process.env.DB_PATH ||
  path.join(__dirname, '..', 'data', 'event-registration.sqlite');

module.exports = {
  PORT,
  DB_PATH,
};
