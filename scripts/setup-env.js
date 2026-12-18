// Creates server/.env from server/.env.example with a random JWT secret (first run only).
// Works on Windows, macOS and Linux: `npm run setup`.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const serverDir = path.join(__dirname, '..', 'server');
const envFile = path.join(serverDir, '.env');

if (fs.existsSync(envFile)) {
  console.log('server/.env already exists, leaving it unchanged.');
} else {
  const template = fs.readFileSync(path.join(serverDir, '.env.example'), 'utf8');
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(envFile, template.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`));
  console.log('Created server/.env with a random JWT_SECRET. Edit MONGO_URI there if needed.');
}
