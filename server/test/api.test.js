import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as connect } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-chars';

let mongo, server, io, url, alice, bob, board, task, aliceCookie, bobCookie;

async function signUp(name) {
  const agent = request.agent(server);
  const res = await agent.post('/api/auth/register')
    .send({ name, email: `${name}@test.dev`, password: 'password123' }).expect(201);
  return [agent, res.headers['set-cookie'][0].split(';')[0]];
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { createServer } = await import('../src/app.js');
  ({ server, io } = createServer());
  await mongoose.model('User').init();
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
  [alice, aliceCookie] = await signUp('alice');
  [bob, bobCookie] = await signUp('bob');
  board = (await alice.post('/api/boards').send({ name: 'Sprint' }).expect(201)).body;
});

after(async () => {
  await io.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const tasks = () => `/api/boards/${board._id}/tasks`;

test('duplicate email and short password are rejected', async () => {
  const body = { name: 'x', email: 'ALICE@test.dev', password: 'password123' };
  await request(server).post('/api/auth/register').send(body).expect(409);
  await request(server).post('/api/auth/register').send({ ...body, password: '1' }).expect(400);
});

test('session cookie is httpOnly and required', async () => {
  const res = await request(server).post('/api/auth/login')
    .send({ email: 'alice@test.dev', password: 'password123' }).expect(200);
  assert.match(res.headers['set-cookie'][0], /HttpOnly; SameSite=Strict|HttpOnly.*SameSite=Strict/);
  assert.equal(res.body.token, undefined);
  await request(server).get('/api/boards').expect(401);
});

test('task numbers stay unique under concurrent creates', async () => {
  const made = await Promise.all(Array.from({ length: 10 }, (_, i) =>
    alice.post(tasks()).send({ title: `T${i}`, dueDate: '2026-01-10' }).expect(201)));
  assert.equal(new Set(made.map((r) => r.body.number)).size, 10);
  task = made[0].body;
});

test('outsiders cannot read or write a board', async () => {
  await bob.get(`/api/boards/${board._id}`).expect(404);
  await bob.post(tasks()).send({ title: 'intrude' }).expect(404);
  await bob.delete(`${tasks()}/${task._id}`).expect(404);
});

test('bad or protected fields are rejected', async () => {
  for (const bad of [{ status: 'garbage' }, { title: '' }, { board: task.board }, { dueDate: '2026-02-30' }]) {
    await alice.patch(`${tasks()}/${task._id}`).send({ version: 0, ...bad }).expect(400);
  }
});

test('a stale edit gets 409 instead of overwriting', async () => {
  const path = `${tasks()}/${task._id}`;
  await alice.patch(path).send({ version: 0, status: 'done' }).expect(200);
  await alice.patch(path).send({ version: 0, title: 'stale' }).expect(409);
});

test('stats treat a task due today as not overdue', async () => {
  const onDay = async (day) => (await alice.get(`/api/boards/${board._id}/stats?today=${day}`).expect(200)).body;
  assert.deepEqual(await onDay('2026-01-10'), { total: 10, done: 1, overdue: 0, dueToday: 9 });
  assert.equal((await onDay('2026-01-11')).overdue, 9);
});

test('only members receive live updates', async () => {
  const open = async (cookie) => {
    const socket = connect(url, { extraHeaders: { cookie }, transports: ['websocket'] });
    await new Promise((res, rej) => socket.on('connect', res).on('connect_error', rej));
    socket.emit('board:join', board._id);
    return socket;
  };
  const [a, b] = [await open(aliceCookie), await open(bobCookie)];
  let leaked = false;
  b.on('board:changed', () => { leaked = true; });
  await new Promise((r) => setTimeout(r, 200));
  const got = new Promise((r) => a.once('board:changed', r));
  await alice.post(tasks()).send({ title: 'live' }).expect(201);
  assert.equal(await got, board._id);
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(leaked, false);
  a.close(); b.close();
});

test('invited members gain access and can be assigned', async () => {
  await bob.post(`/api/boards/${board._id}/members`).send({ email: 'alice@test.dev' }).expect(404);
  await alice.post(`/api/boards/${board._id}/members`).send({ email: 'bob@test.dev' }).expect(204);
  const res = await bob.get(`/api/boards/${board._id}`).expect(200);
  const bobId = res.body.members.find((m) => m.name === 'bob')._id;
  await bob.post(tasks()).send({ title: 'mine', assignee: bobId }).expect(201);
});
