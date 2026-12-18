import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { api, clearDB, registerUser, setupDB, teardownDB } from './helpers.js';
import { User } from '../src/models/User.js';

before(setupDB);
beforeEach(clearDB);
after(teardownDB);

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ADA@Example.com ', password: 'password123' })
      .expect(201);

    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'ada@example.com');
    assert.equal(res.body.user.password, undefined, 'password must not be returned');

    const stored = await User.findOne({ email: 'ada@example.com' }).select('+password');
    assert.notEqual(stored.password, 'password123');
    assert.match(stored.password, /^\$2[aby]\$/);
  });

  it('rejects invalid input with field-level details', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' })
      .expect(400);

    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('rejects a duplicate email with 409', async () => {
    await registerUser({ email: 'dup@example.com' });
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'dup@example.com', password: 'password123' })
      .expect(409);
    assert.match(res.body.error.message, /already exists/);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const { user, password } = await registerUser();
    const res = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    assert.ok(res.body.token);
    assert.equal(res.body.user.id, user.id);
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const { user } = await registerUser();
    const wrong = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' })
      .expect(401);
    const unknown = await api()
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' })
      .expect(401);
    assert.equal(wrong.body.error.message, unknown.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user with a valid token', async () => {
    const { user, auth } = await registerUser();
    const res = await api().get('/api/auth/me').set('Authorization', auth).expect(200);
    assert.equal(res.body.user.email, user.email);
  });

  it('rejects missing and invalid tokens', async () => {
    await api().get('/api/auth/me').expect(401);
    await api().get('/api/auth/me').set('Authorization', 'Bearer garbage').expect(401);
  });
});

describe('general error handling', () => {
  it('returns 404 JSON for unknown routes', async () => {
    const res = await api().get('/api/nope').expect(404);
    assert.match(res.body.error.message, /Route not found/);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
    assert.equal(res.body.error.message, 'Malformed JSON body');
  });
});
