// ทดสอบการพิสูจน์ตัวตน (บท 10)
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { PASSWORD, createTestApp } from './helpers.js';

let ctx;
before(async () => { ctx = await createTestApp(); });
after(() => ctx.close());

test('สมัคร → 201, ได้คุกกี HttpOnly + SameSite=Lax และไม่มีรหัสผ่านในคำตอบ', async () => {
  const res = await request(ctx.app)
    .post('/api/auth/register')
    .send({ email: 'Ploy@Test.local', password: PASSWORD, displayName: 'พลอย' })
    .expect(201);

  assert.equal(res.body.email, 'ploy@test.local'); // เก็บเป็นตัวพิมพ์เล็ก
  assert.equal(res.body.role, 'customer');
  assert.equal(JSON.stringify(res.body).includes('password'), false);

  const cookie = res.headers['set-cookie'][0];
  assert.match(cookie, /ccq_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
});

test('รหัสผ่านถูกเก็บเป็นแฮช Argon2id ไม่ใช่ข้อความจริง', async () => {
  const { rows } = await ctx.db.query("SELECT password_hash FROM users WHERE email = 'ploy@test.local'");
  assert.match(rows[0].password_hash, /^\$argon2id\$/);
  assert.equal(rows[0].password_hash.includes(PASSWORD), false);
});

test('ฐานข้อมูลเก็บแฮชของโทเคนเซสชัน ไม่ใช่โทเคนจริง', async () => {
  const res = await request(ctx.app).post('/api/auth/login').send({ email: 'ploy@test.local', password: PASSWORD });
  const token = res.headers['set-cookie'][0].match(/ccq_session=([^;]+)/)[1];
  const { rows } = await ctx.db.query('SELECT token_hash FROM sessions');
  assert.ok(rows.length > 0);
  assert.ok(rows.every((r) => r.token_hash !== token));
});

test('สมัครด้วยอีเมลซ้ำ → 409', async () => {
  await request(ctx.app)
    .post('/api/auth/register')
    .send({ email: 'ploy@test.local', password: PASSWORD, displayName: 'ซ้ำ' })
    .expect(409);
});

test('ข้อมูลสมัครผิด → 422 รายช่อง', async () => {
  const res = await request(ctx.app)
    .post('/api/auth/register')
    .send({ email: 'not-an-email', password: 'short', displayName: '' })
    .expect(422);
  assert.deepEqual(Object.keys(res.body.errors).sort(), ['displayName', 'email', 'password']);
});

test('mass assignment: แอบส่ง role=staff มา ก็ยังเป็น customer', async () => {
  const res = await request(ctx.app)
    .post('/api/auth/register')
    .send({ email: 'hacker@test.local', password: PASSWORD, displayName: 'แฮก', role: 'staff' })
    .expect(201);
  assert.equal(res.body.role, 'customer');
});

test('รหัสผิด และอีเมลที่ไม่มี ได้ 401 ข้อความเดียวกัน', async () => {
  const wrong = await request(ctx.app).post('/api/auth/login').send({ email: 'ploy@test.local', password: 'wrong-password' }).expect(401);
  const missing = await request(ctx.app).post('/api/auth/login').send({ email: 'nobody@test.local', password: 'wrong-password' }).expect(401);
  assert.equal(wrong.body.title, missing.body.title);
});

test('me → logout → me ได้ 401 (เซสชันถูกลบที่เซิร์ฟเวอร์จริง)', async () => {
  const agent = request.agent(ctx.app);
  await agent.post('/api/auth/login').send({ email: 'ploy@test.local', password: PASSWORD }).expect(200);
  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.displayName, 'พลอย');

  await agent.post('/api/auth/logout').expect(204);
  await agent.get('/api/auth/me').expect(401);
});

test('คุกกีปลอม → ถือว่ายังไม่ล็อกอิน', async () => {
  await request(ctx.app).get('/api/auth/me').set('Cookie', 'ccq_session=fake-token').expect(401);
});

test('ลองล็อกอินเกินจำนวนที่กำหนด → 429', async () => {
  const limited = await createTestApp({ loginRateLimit: 3 });
  try {
    for (let i = 0; i < 3; i += 1) {
      await request(limited.app).post('/api/auth/login').send({ email: 'x@test.local', password: 'wrong-password' }).expect(401);
    }
    await request(limited.app).post('/api/auth/login').send({ email: 'x@test.local', password: 'wrong-password' }).expect(429);
  } finally {
    await limited.close();
  }
});
