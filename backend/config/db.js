const path = require('path');
const { sequelize } = require('../models');

/**
 * Connects to SQLite via Sequelize (storage from SQLITE_PATH or ./data/ufz.sqlite).
 */
async function connectDB() {
  await sequelize.authenticate();
  const alter = process.env.SQLITE_SYNC_ALTER === 'true';
  await sequelize.sync({ alter });
  const rel = process.env.SQLITE_PATH || path.join('data', 'ufz.sqlite');
  console.log(`SQLite connected (${rel}) sync alter=${alter}`);
  return sequelize;
}

module.exports = { connectDB };
