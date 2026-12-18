import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { api, clearDB, registerUser, setupDB, teardownDB } from './helpers.js';
import { Application } from '../src/models/Application.js';

before(setupDB);
after(teardownDB);

let alice;
let bob;

beforeEach(async () => {
  await clearDB();
  alice = await registerUser({ name: 'Alice' });
  bob = await registerUser({ name: 'Bob' });
});

const create = (who, body) =>
  api().post('/api/applications').set('Authorization', who.auth).send(body);

describe('POST /api/applications', () => {
  it('creates an application and records the initial status', async () => {
    const res = await create(alice, {
      company: 'Acme',
      position: 'Frontend Developer',
      status: 'applied',
      salary: '65000',
      jobUrl: '',
    }).expect(201);

    assert.equal(res.body.company, 'Acme');
    assert.equal(res.body.salary, 65000, 'numeric strings are coerced');
    assert.equal(res.body.jobUrl, undefined, 'empty strings are dropped');
    assert.ok(res.body.appliedAt, 'appliedAt is set when status is applied');
    assert.deepEqual(
      res.body.statusHistory.map((h) => h.status),
      ['applied'],
    );

    const inDb = await Application.findById(res.body.id);
    assert.equal(inDb.user.toString(), alice.user.id);
  });

  it('validates required fields, enums and unknown keys', async () => {
    const res = await create(alice, {
      company: ' ',
      status: 'hired',
      jobUrl: 'not a url',
      user: bob.user.id,
    }).expect(400);

    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('company'));
    assert.ok(fields.includes('position'));
    assert.ok(fields.includes('status'));
    assert.ok(fields.includes('jobUrl'));
    // `user` is not allowed in the body, so ownership can't be spoofed.
    assert.ok(res.body.error.details.some((d) => /user/.test(d.message)));
  });

  it('requires authentication', async () => {
    await api().post('/api/applications').send({ company: 'A', position: 'B' }).expect(401);
  });
});

describe('GET /api/applications', () => {
  beforeEach(async () => {
    await create(alice, { company: 'Acme', position: 'Backend Dev', status: 'applied' });
    await create(alice, { company: 'Globex', position: 'Frontend Dev', status: 'interview' });
    await create(alice, { company: 'Initech', position: 'QA (Manual)', status: 'wishlist' });
    await create(bob, { company: 'Bob Corp', position: 'CTO' });
  });

  it("returns only the current user's applications", async () => {
    const res = await api().get('/api/applications').set('Authorization', alice.auth).expect(200);
    assert.equal(res.body.items.length, 3);
    assert.equal(res.body.pagination.total, 3);
    assert.ok(res.body.items.every((a) => a.user === alice.user.id));
  });

  it('filters by status and searches case-insensitively', async () => {
    const byStatus = await api()
      .get('/api/applications?status=interview')
      .set('Authorization', alice.auth)
      .expect(200);
    assert.deepEqual(
      byStatus.body.items.map((a) => a.company),
      ['Globex'],
    );

    const bySearch = await api()
      .get('/api/applications?search=front')
      .set('Authorization', alice.auth)
      .expect(200);
    assert.deepEqual(
      bySearch.body.items.map((a) => a.company),
      ['Globex'],
    );
  });

  it('treats search text literally (regex characters are escaped)', async () => {
    const res = await api()
      .get(`/api/applications?search=${encodeURIComponent('(Manual)')}`)
      .set('Authorization', alice.auth)
      .expect(200);
    assert.deepEqual(
      res.body.items.map((a) => a.company),
      ['Initech'],
    );
  });

  it('sorts and paginates', async () => {
    const res = await api()
      .get('/api/applications?sort=company&limit=2&page=2')
      .set('Authorization', alice.auth)
      .expect(200);
    assert.deepEqual(
      res.body.items.map((a) => a.company),
      ['Initech'],
    );
    assert.deepEqual(res.body.pagination, { page: 2, limit: 2, total: 3, pages: 2 });
  });

  it('rejects invalid query parameters', async () => {
    await api()
      .get('/api/applications?limit=1000&sort=password')
      .set('Authorization', alice.auth)
      .expect(400);
  });
});

describe('GET /api/applications/stats', () => {
  it('counts applications by status and computes the response rate', async () => {
    await create(alice, { company: 'A', position: 'X', status: 'applied' });
    await create(alice, { company: 'B', position: 'X', status: 'interview' });
    await create(alice, { company: 'C', position: 'X', status: 'offer' });
    await create(alice, { company: 'D', position: 'X', status: 'rejected' });
    await create(alice, { company: 'E', position: 'X' });
    await create(bob, { company: 'F', position: 'X', status: 'offer' });

    const res = await api()
      .get('/api/applications/stats')
      .set('Authorization', alice.auth)
      .expect(200);

    assert.equal(res.body.total, 5);
    assert.deepEqual(res.body.byStatus, {
      wishlist: 1,
      applied: 1,
      interview: 1,
      offer: 1,
      rejected: 1,
    });
    assert.equal(res.body.responseRate, 50); // 2 of 4 submitted
  });

  it('counts an application that reached interview and was later rejected', async () => {
    const { id } = (await create(alice, { company: 'A', position: 'X', status: 'applied' })).body;
    const patch = (status) =>
      api().patch(`/api/applications/${id}`).set('Authorization', alice.auth).send({ status });
    await patch('interview').expect(200);
    await patch('rejected').expect(200);
    await create(alice, { company: 'B', position: 'X', status: 'applied' });

    const res = await api()
      .get('/api/applications/stats')
      .set('Authorization', alice.auth)
      .expect(200);
    assert.equal(res.body.byStatus.rejected, 1);
    assert.equal(res.body.responseRate, 50); // 1 of 2 submitted reached interview
  });

  it('returns zeros for a new user', async () => {
    const res = await api()
      .get('/api/applications/stats')
      .set('Authorization', alice.auth)
      .expect(200);
    assert.equal(res.body.total, 0);
    assert.equal(res.body.responseRate, 0);
  });
});

describe('single application routes', () => {
  let app;
  beforeEach(async () => {
    app = (await create(alice, { company: 'Acme', position: 'Dev' })).body;
  });

  it('reads an application', async () => {
    const res = await api()
      .get(`/api/applications/${app.id}`)
      .set('Authorization', alice.auth)
      .expect(200);
    assert.equal(res.body.company, 'Acme');
  });

  it('updates fields and appends to status history only on status change', async () => {
    await api()
      .patch(`/api/applications/${app.id}`)
      .set('Authorization', alice.auth)
      .send({ notes: 'Referred by Sam' })
      .expect(200);

    const res = await api()
      .patch(`/api/applications/${app.id}`)
      .set('Authorization', alice.auth)
      .send({ status: 'interview' })
      .expect(200);

    assert.equal(res.body.notes, 'Referred by Sam');
    assert.deepEqual(
      res.body.statusHistory.map((h) => h.status),
      ['wishlist', 'interview'],
    );
  });

  it('rejects an empty update', async () => {
    await api()
      .patch(`/api/applications/${app.id}`)
      .set('Authorization', alice.auth)
      .send({})
      .expect(400);
  });

  it('deletes an application', async () => {
    await api().delete(`/api/applications/${app.id}`).set('Authorization', alice.auth).expect(204);
    assert.equal(await Application.countDocuments(), 0);
  });

  it("hides other users' applications behind 404", async () => {
    await api().get(`/api/applications/${app.id}`).set('Authorization', bob.auth).expect(404);
    await api()
      .patch(`/api/applications/${app.id}`)
      .set('Authorization', bob.auth)
      .send({ status: 'offer' })
      .expect(404);
    await api().delete(`/api/applications/${app.id}`).set('Authorization', bob.auth).expect(404);
    assert.equal(await Application.countDocuments(), 1);
  });

  it('returns 404 for malformed and unknown ids', async () => {
    await api().get('/api/applications/not-an-id').set('Authorization', alice.auth).expect(404);
    await api()
      .get('/api/applications/507f1f77bcf86cd799439011')
      .set('Authorization', alice.auth)
      .expect(404);
  });
});

describe('form-style input', () => {
  it('treats blank optional fields as unset instead of 0 or an invalid date', async () => {
    const res = await create(alice, {
      company: 'Blank Ltd',
      position: 'Dev',
      salary: '',
      appliedAt: '',
      location: '',
    }).expect(201);
    assert.equal(res.body.salary, undefined);
    assert.equal(res.body.appliedAt, undefined);
    assert.equal(res.body.location, undefined);
  });

  it('clears an optional field when it is sent blank on update', async () => {
    const { id } = (await create(alice, { company: 'A', position: 'B', salary: 50000 })).body;
    const res = await api()
      .patch(`/api/applications/${id}`)
      .set('Authorization', alice.auth)
      .send({ salary: '' })
      .expect(200);
    assert.equal(res.body.salary, undefined);
  });

  it('rejects non-numeric salary and invalid dates', async () => {
    const res = await create(alice, {
      company: 'A',
      position: 'B',
      salary: 'lots',
      appliedAt: 'yesterday-ish',
    }).expect(400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['appliedAt', 'salary']);
  });
});
