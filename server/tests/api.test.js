// Integration tests. Uses MONGODB_TEST_URI if set, otherwise starts an in-memory MongoDB.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';

let mongod;
const app = createApp();

beforeAll(async () => {
  let uri = process.env.MONGODB_TEST_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
    uri = mongod.getUri();
  }
  await mongoose.connect(uri, { dbName: 'feedback_test' });
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await mongod?.stop();
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

async function adminAgent(email = 'admin@example.com') {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Admin', email, password: 'password123' }).expect(201);
  return agent;
}

const sampleForm = {
  title: 'Course feedback',
  description: 'Tell us about the course',
  fields: [
    { key: 'name', label: 'Your name', type: 'text', required: true },
    { key: 'rating', label: 'Rate the course', type: 'rating', min: 1, max: 5, required: true },
    { key: 'improve', label: 'What could be improved', type: 'text', required: false },
  ],
};

describe('auth', () => {
  it('registers, reads the session, logs out and logs back in', async () => {
    const agent = await adminAgent();
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.admin.email).toBe('admin@example.com');
    await agent.post('/api/auth/logout').expect(200);
    await agent.get('/api/auth/me').expect(401);
    await agent.post('/api/auth/login').send({ email: 'admin@example.com', password: 'wrong-pass' }).expect(401);
    await agent.post('/api/auth/login').send({ email: 'ADMIN@example.com', password: 'password123' }).expect(200);
  });
  it('rejects duplicate emails and weak passwords', async () => {
    await adminAgent();
    await request(app).post('/api/auth/register').send({ name: 'X', email: 'admin@example.com', password: 'password123' }).expect(409);
    await request(app).post('/api/auth/register').send({ name: 'X', email: 'b@example.com', password: 'short' }).expect(400);
  });
  it('protects form routes', async () => {
    await request(app).get('/api/forms').expect(401);
  });
});

describe('forms', () => {
  it('parses plain-text instructions into fields', async () => {
    const agent = await adminAgent();
    const res = await agent.post('/api/forms/parse').send({ instructions: 'Ask their name\nRate the teaching 1-5' }).expect(200);
    expect(res.body.fields).toHaveLength(2);
    expect(res.body.fields[1].type).toBe('rating');
  });

  it('creates, lists, updates and deletes forms, isolated per admin', async () => {
    const agent = await adminAgent();
    const created = await agent.post('/api/forms').send(sampleForm).expect(201);
    const { _id, slug } = created.body.form;
    expect(slug).toMatch(/^[a-z0-9]{10}$/);

    const list = await agent.get('/api/forms').expect(200);
    expect(list.body.forms).toHaveLength(1);
    expect(list.body.forms[0].stats.total).toBe(0);

    await agent.patch(`/api/forms/${_id}`).send({ isActive: false }).expect(200);

    const other = await adminAgent('other@example.com');
    await other.get(`/api/forms/${_id}`).expect(404);
    await other.delete(`/api/forms/${_id}`).expect(404);
    expect((await other.get('/api/forms')).body.forms).toHaveLength(0);

    await agent.delete(`/api/forms/${_id}`).expect(200);
    await agent.get(`/api/forms/${_id}`).expect(404);
  });

  it('validates fields', async () => {
    const agent = await adminAgent();
    await agent.post('/api/forms').send({ title: 'x', fields: [] }).expect(400);
    await agent.post('/api/forms').send({ title: 'x', fields: [{ key: 'c', label: 'Pick', type: 'choice', options: [] }] }).expect(400);
  });
});

describe('public chat', () => {
  it('runs a full conversation and stores typed answers', async () => {
    const agent = await adminAgent();
    const { _id, slug } = (await agent.post('/api/forms').send(sampleForm).expect(201)).body.form;

    const info = await request(app).get(`/api/public/forms/${slug}`).expect(200);
    expect(info.body.form.title).toBe('Course feedback');
    expect(info.body.form.fields).toBeUndefined();

    const start = await request(app).post(`/api/public/forms/${slug}/start`).expect(201);
    expect(start.body.reply).toMatch(/name/i);
    const base = `/api/public/forms/${slug}/responses/${start.body.responseId}`;

    let turn = await request(app).post(`${base}/messages`).send({ text: 'Priya' }).expect(200);
    expect(turn.body.done).toBe(false);
    // Out-of-range rating is rejected and asked again
    turn = await request(app).post(`${base}/messages`).send({ text: '9' }).expect(200);
    expect(turn.body.progress).toBeCloseTo(0.33, 1);
    turn = await request(app).post(`${base}/messages`).send({ text: '4' }).expect(200);
    turn = await request(app).post(`${base}/messages`).send({ text: 'skip' }).expect(200);
    expect(turn.body.done).toBe(true);
    expect(turn.body.progress).toBe(1);

    await request(app).post(`${base}/messages`).send({ text: 'more' }).expect(409);

    const resumed = await request(app).get(base).expect(200);
    expect(resumed.body.done).toBe(true);
    expect(resumed.body.messages.length).toBeGreaterThan(4);

    const responses = (await agent.get(`/api/forms/${_id}/responses`).expect(200)).body.responses;
    expect(responses).toHaveLength(1);
    expect(responses[0]).toMatchObject({ status: 'completed', respondentName: 'Priya' });
    expect(responses[0].answers).toMatchObject({ name: 'Priya', rating: 4, improve: '(skipped)' });

    const csv = await agent.get(`/api/forms/${_id}/export.csv`).expect(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toContain('Your name,Rate the course,What could be improved');
    expect(csv.text).toContain('Priya,4,(skipped)');

    const summary = await agent.post(`/api/forms/${_id}/summary`).expect(200);
    expect(summary.body.basedOn).toBe(1);

    const list = await agent.get('/api/forms').expect(200);
    expect(list.body.forms[0].stats).toEqual({ total: 1, completed: 1, inProgress: 0 });
  });

  it('rejects inactive forms and unknown links', async () => {
    const agent = await adminAgent();
    const { _id, slug } = (await agent.post('/api/forms').send(sampleForm)).body.form;
    await agent.patch(`/api/forms/${_id}`).send({ isActive: false }).expect(200);
    await request(app).post(`/api/public/forms/${slug}/start`).expect(410);
    await request(app).get('/api/public/forms/doesnotexist').expect(404);
  });

  it('does not let a conversation be read through another form link', async () => {
    const agent = await adminAgent();
    const a = (await agent.post('/api/forms').send(sampleForm)).body.form;
    const b = (await agent.post('/api/forms').send({ ...sampleForm, title: 'Other' })).body.form;
    const start = await request(app).post(`/api/public/forms/${a.slug}/start`).expect(201);
    await request(app).get(`/api/public/forms/${b.slug}/responses/${start.body.responseId}`).expect(404);
  });
});

describe('concurrency', () => {
  it('never loses messages when two are sent at once', async () => {
    const agent = await adminAgent();
    const { slug } = (await agent.post('/api/forms').send(sampleForm)).body.form;
    const start = await request(app).post(`/api/public/forms/${slug}/start`).expect(201);
    const base = `/api/public/forms/${slug}/responses/${start.body.responseId}`;
    const results = await Promise.all([
      request(app).post(`${base}/messages`).send({ text: 'Priya' }),
      request(app).post(`${base}/messages`).send({ text: 'Arjun' }),
    ]);
    const ok = results.filter((r) => r.status === 200).length;
    expect(ok).toBeGreaterThanOrEqual(1);
    results.filter((r) => r.status !== 200).forEach((r) => expect(r.status).toBe(409));
    const convo = (await request(app).get(base).expect(200)).body;
    // greeting + one (user, model) pair per accepted message, nothing dropped or interleaved
    expect(convo.messages).toHaveLength(1 + ok * 2);
  });
});
