const crypto = require('node:crypto');

function issueToken() {
  return crypto.randomBytes(32).toString('hex');
}

module.exports = {
  issueToken,
};
