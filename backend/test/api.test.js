// integration test ของ API ทั่วไป: health, เมนู, รูปแบบข้อผิดพลาด
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp } from './helpers.js';

let ctx;
before(async () => { ctx = await createTestApp(); });
after(() => ctx.close());

describe('health', () => {
  test('GET /api/health → 200', async () => {
    const res = await request(ctx.app).get('/api/health').expect(200);
    assert.deepEqual(res.body, { status: 'ok' });
  });

  test('GET /api/ready → 200 เมื่อฐานข้อมูลพร้อม', async () => {
    await request(ctx.app).get('/api/ready').expect(200);
  });
});

describe('GET /api/drinks', () => {
  test('คืนเมนูทั้งหมด 8 รายการ', async () => {
    const res = await request(ctx.app).get('/api/drinks').expect(200);
    assert.equal(res.body.length, 8);
    assert.deepEqual(Object.keys(res.body[0]).sort(), ['description', 'id', 'name', 'price', 'sku']);
  });

  test('ค้นหาภาษาไทยได้', async () => {
    const res = await request(ctx.app).get('/api/drinks').query({ q: 'ลาเต้' }).expect(200);
    assert.deepEqual(res.body.map((d) => d.sku).sort(), ['LATTE', 'MATCHA-LATTE']);
  });

  test('ค้นไม่เจอ → 200 พร้อมอาร์เรย์ว่าง', async () => {
    const res = await request(ctx.app).get('/api/drinks').query({ q: 'zzz' }).expect(200);
    assert.deepEqual(res.body, []);
  });

  test('SQL injection ในคำค้นไม่ได้ผล (คิวรีมีพารามิเตอร์)', async () => {
    const res = await request(ctx.app).get('/api/drinks').query({ q: "' OR 1=1 --" }).expect(200);
    assert.deepEqual(res.body, []);
  });

  test('ค้นด้วย % ไม่ได้ทุกรายการ (escape LIKE แล้ว)', async () => {
    const res = await request(ctx.app).get('/api/drinks').query({ q: '%' }).expect(200);
    assert.deepEqual(res.body, []);
  });

  test('แบ่งหน้าด้วย limit/offset', async () => {
    const res = await request(ctx.app).get('/api/drinks').query({ limit: 3, offset: 3 }).expect(200);
    assert.deepEqual(res.body.map((d) => d.id), [4, 5, 6]);
  });

  test('limit เกินขอบเขต → 422 problem details', async () => {
    const res = await request(ctx.app).get('/api/drinks').query({ limit: 51 }).expect(422);
    assert.match(res.headers['content-type'], /application\/problem\+json/);
    assert.ok(res.body.errors.limit);
  });

  test('GET /api/drinks/2 → ลาเต้, id ไม่มีหรือไม่ใช่ตัวเลข → 404', async () => {
    const res = await request(ctx.app).get('/api/drinks/2').expect(200);
    assert.equal(res.body.sku, 'LATTE');
    await request(ctx.app).get('/api/drinks/999').expect(404);
    await request(ctx.app).get('/api/drinks/abc').expect(404);
  });
});

describe('ข้อผิดพลาดสม่ำเสมอ', () => {
  test('เส้นทางที่ไม่มี → 404 problem details พร้อม requestId', async () => {
    const res = await request(ctx.app).get('/api/nope').expect(404);
    assert.equal(res.body.status, 404);
    assert.equal(res.body.requestId, res.headers['x-request-id']);
  });

  test('JSON พัง → 400', async () => {
    await request(ctx.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);
  });

  test('เนื้อหาใหญ่เกิน 10kb → 413', async () => {
    await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'a@b.co', password: 'x'.repeat(20_000) })
      .expect(413);
  });

  test('มีส่วนหัวความปลอดภัยจาก helmet และไม่บอกว่าใช้ Express', async () => {
    const res = await request(ctx.app).get('/api/health');
    assert.ok(res.headers['content-security-policy']);
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});
