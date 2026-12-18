// Must run before the app's config is loaded, so the app is imported dynamically.
process.env.NODE_ENV = 'test';

const { default: request } = await import('supertest');
const { default: mongoose } = await import('mongoose');
const { createApp } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');

export const app = createApp();
export const api = () => request(app);

export async function setupDB() {
  await connectDB(env.mongoUri);
  // Guard against ever dropping a real database.
  const { name } = mongoose.connection;
  if (!name.endsWith('_test')) {
    await disconnectDB();
    throw new Error(`Refusing to run tests against "${name}": database name must end in _test`);
  }
  await mongoose.connection.syncIndexes();
}

export async function clearDB() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function teardownDB() {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
}

let counter = 0;
/** Registers a fresh user and returns { token, user, auth } where auth is the header value. */
export async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await api().post('/api/auth/register').send(body).expect(201);
  return { ...res.body, auth: `Bearer ${res.body.token}`, password: body.password };
}
