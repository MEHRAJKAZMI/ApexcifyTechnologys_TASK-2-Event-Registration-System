const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const { initializeSchema } = require('./schema');
const { seedDatabase } = require('./seed');

function createDatabase({ filename, seedDemoData = false } = {}) {
  if (!filename) {
    throw new Error('A database filename is required.');
  }

  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(db);

  if (seedDemoData) {
    seedDatabase(db);
  }

  return db;
}

module.exports = {
  createDatabase,
};
