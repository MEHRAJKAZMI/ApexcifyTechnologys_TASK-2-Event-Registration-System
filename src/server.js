const { createApp } = require('./app');
const { PORT, DB_PATH } = require('./config');
const { createDatabase } = require('./db');

const db = createDatabase({
  filename: DB_PATH,
  seedDemoData: true,
});

const app = createApp({ db });

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Event registration API listening on port ${PORT}`);
  });
}

module.exports = {
  app,
  db,
};
