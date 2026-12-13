const morgan = require('morgan');

function requestLogger() {
  if (process.env.NODE_ENV === 'production') {
    return morgan('combined');
  }
  return morgan('dev');
}

module.exports = { requestLogger };
