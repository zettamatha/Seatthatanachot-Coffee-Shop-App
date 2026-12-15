// ทดสอบคำสั่งซื้อ: ขั้นตอนหลักของร้าน + การกำหนดสิทธิ์ (BOLA 4 กรณี ตามบท 10)
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createTestApp, newCustomer, staffAgent, validOrder } from './helpers.js';

let ctx;
before(async () => { ctx = await createTestApp(); });
after(() => ctx.close());

describe('POST /api/orders', () => {
  test('ยังไม่ล็อกอิน → 401', async () => {
    await request(ctx.app).post('/api/orders').send(validOrder()).expect(401);
  });

  test('ข้อมูลถูก → 201 ได้หมายเลขคิว ราคาจากเมนู และส่วนหัว Location', async () => {
    const alice = await newCustomer(ctx.app);
    const res = await alice.post('/api/orders').send(validOrder()).expect(201);
    assert.equal(res.body.drinkName, 'ลาเต้');
    assert.equal(res.body.price, 55);
    assert.equal(res.body.status, 'waiting');
    assert.ok(res.body.queueNumber >= 1);
    assert.equal(res.headers.location, `/api/orders/${res.body.id}`);
    assert.equal(res.body.userId, undefined); // ไม่เปิดเผยข้อมูลเกินจำเป็น
    assert.match(res.headers['cache-control'], /no-store/);
  });

  test('ข้อมูลผิด → 422 พร้อม errors รายช่อง', async () => {
    const alice = await newCustomer(ctx.app);
    const res = await alice.post('/api/orders').send({ drinkId: 2, customer: '', sweetness: 30 }).expect(422);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['customer', 'sweetness']);
  });

  test('เครื่องดื่มที่ไม่มี → 422 ที่ช่อง drinkId', async () => {
    const alice = await newCustomer(ctx.app);
    const res = await alice.post('/api/orders').send(validOrder({ drinkId: 999 })).expect(422);
    assert.ok(res.body.errors.drinkId);
  });

  test('mass assignment: ส่ง price/status/userId มาเอง จะถูกเมิน', async () => {
    const alice = await newCustomer(ctx.app);
    const res = await alice
      .post('/api/orders')
      .send(validOrder({ price: 1, status: 'picked_up', userId: 1, queueNumber: 1 }))
      .expect(201);
    assert.equal(res.body.price, 55);
    assert.equal(res.body.status, 'waiting');
  });

  test('สั่งพร้อมกัน 5 รายการ ได้เลขคิวไม่ซ้ำกัน (ธุรกรรม + ล็อก)', async () => {
    const alice = await newCustomer(ctx.app);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => alice.post('/api/orders').send(validOrder())),
    );
    const numbers = results.map((r) => r.body.queueNumber);
    assert.equal(new Set(numbers).size, 5);
  });
});

describe('Idempotency-Key: กดส่งซ้ำ/เน็ตหลุดแล้วลองใหม่ ไม่ได้คิวซ้ำ', () => {
  const countOrdersWithKey = async (key) => {
    const { rows } = await ctx.db.query(
      'SELECT count(*)::int AS n FROM orders WHERE idempotency_key = $1',
      [key],
    );
    return rows[0].n;
  };

  test('key เดิม + ข้อมูลเดิม → ครั้งแรก 201 ครั้งต่อไป 200 ได้คำสั่งซื้อเดิม', async () => {
    const alice = await newCustomer(ctx.app);
    const key = 'retry-key-0001';
    const first = await alice.post('/api/orders').set('Idempotency-Key', key).send(validOrder()).expect(201);
    const again = await alice.post('/api/orders').set('Idempotency-Key', key).send(validOrder()).expect(200);
    assert.equal(again.body.id, first.body.id);
    assert.equal(again.body.queueNumber, first.body.queueNumber);
    assert.equal(again.headers['idempotent-replayed'], 'true');
    assert.equal(await countOrdersWithKey(key), 1);
  });

  test('ส่ง key เดิมพร้อมกัน 5 ครั้ง → สร้างจริงแค่ 1 รายการ', async () => {
    const alice = await newCustomer(ctx.app);
    const key = 'parallel-key-0001';
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        alice.post('/api/orders').set('Idempotency-Key', key).send(validOrder())),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 200, 200, 201]);
    assert.equal(new Set(results.map((r) => r.body.id)).size, 1);
    assert.equal(await countOrdersWithKey(key), 1);
  });

  test('key เดิม แต่ข้อมูลต่าง → 409 (ไม่เอาคำสั่งซื้อเก่ามาตอบผิด ๆ)', async () => {
    const alice = await newCustomer(ctx.app);
    const key = 'reused-key-0001';
    await alice.post('/api/orders').set('Idempotency-Key', key).send(validOrder()).expect(201);
    await alice
      .post('/api/orders')
      .set('Idempotency-Key', key)
      .send(validOrder({ sweetness: 100 }))
      .expect(409);
    assert.equal(await countOrdersWithKey(key), 1);
  });

  test('ผู้ใช้สองคนใช้ key เดียวกัน → แยกกัน ต่างคนต่างได้ 201', async () => {
    const alice = await newCustomer(ctx.app);
    const bob = await newCustomer(ctx.app);
    const key = 'shared-key-0001';
    const a = await alice.post('/api/orders').set('Idempotency-Key', key).send(validOrder()).expect(201);
    const b = await bob.post('/api/orders').set('Idempotency-Key', key).send(validOrder()).expect(201);
    assert.notEqual(a.body.id, b.body.id); // bob ไม่ได้เห็นคำสั่งซื้อของ alice
  });

  test('key รูปแบบผิด (สั้นไป/มีอักขระแปลก) → 400 และไม่สร้างคำสั่งซื้อ', async () => {
    const alice = await newCustomer(ctx.app);
    for (const bad of ['short', 'has space inside', "x'; DROP TABLE orders;--"]) {
      await alice.post('/api/orders').set('Idempotency-Key', bad).send(validOrder()).expect(400);
    }
    const mine = await alice.get('/api/orders').expect(200);
    assert.equal(mine.body.length, 0);
  });
});

describe('CSRF: ฟอร์มจากเว็บอื่นส่งคำสั่งซื้อแทนเราไม่ได้', () => {
  // เว็บอื่นส่ง <form> ข้ามโดเมนได้แค่ content-type แบบ "simple" (form-urlencoded, text/plain)
  // ถ้าจะส่ง application/json เบราว์เซอร์ต้องถาม CORS ก่อน ซึ่งเซิร์ฟเวอร์เราไม่อนุญาต
  // เทสต์นี้สมมติกรณีแย่สุด: คุกกีเซสชันติดไปด้วย (agent ล็อกอินแล้ว) ก็ยังสร้างคำสั่งซื้อไม่ได้
  test('form-urlencoded → ไม่สร้างคำสั่งซื้อ', async () => {
    const alice = await newCustomer(ctx.app);
    const res = await alice
      .post('/api/orders')
      .type('form')
      .send('drinkId=2&customer=attacker&sweetness=50');
    assert.notEqual(res.status, 201);
    assert.equal((await alice.get('/api/orders').expect(200)).body.length, 0);
  });

  test('text/plain ที่หน้าตาเหมือน JSON → ไม่สร้างคำสั่งซื้อ', async () => {
    const alice = await newCustomer(ctx.app);
    const res = await alice
      .post('/api/orders')
      .set('Content-Type', 'text/plain')
      .send(JSON.stringify(validOrder()));
    assert.notEqual(res.status, 201);
    assert.equal((await alice.get('/api/orders').expect(200)).body.length, 0);
  });

  test('คุกกีเซสชันตั้ง SameSite=Lax และ HttpOnly', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ email: 'csrf-cookie@test.local', password: 'password-123', displayName: 'คุกกี' })
      .expect(201);
    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('ccq_session='));
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /HttpOnly/i);
  });
});

describe('BOLA: GET /api/orders/:id (4 กรณี)', () => {
  let orderId;
  let owner;
  before(async () => {
    owner = await newCustomer(ctx.app, 'เจ้าของ');
    orderId = (await owner.post('/api/orders').send(validOrder())).body.id;
  });

  test('1) เจ้าของ → 200', async () => {
    await owner.get(`/api/orders/${orderId}`).expect(200);
  });

  test('2) ผู้ใช้อื่น → 404 (ไม่บอกว่ารายการนี้มีอยู่)', async () => {
    const other = await newCustomer(ctx.app, 'คนอื่น');
    await other.get(`/api/orders/${orderId}`).expect(404);
  });

  test('3) ยังไม่ล็อกอิน → 401', async () => {
    await request(ctx.app).get(`/api/orders/${orderId}`).expect(401);
  });

  test('4) พนักงาน (สิทธิ์สูง) → 200', async () => {
    const staff = await staffAgent(ctx.app);
    await staff.get(`/api/orders/${orderId}`).expect(200);
  });

  test('GET /api/orders เห็นเฉพาะของตัวเอง', async () => {
    const other = await newCustomer(ctx.app);
    await other.post('/api/orders').send(validOrder({ customer: 'อื่น' })).expect(201);
    const res = await other.get('/api/orders').expect(200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].customer, 'อื่น');
  });
});

describe('สถานะคำสั่งซื้อ', () => {
  test('คิวรวมดูได้เฉพาะพนักงาน: ลูกค้า → 403', async () => {
    const alice = await newCustomer(ctx.app);
    await alice.get('/api/orders/queue').expect(403);
    const staff = await staffAgent(ctx.app);
    const res = await staff.get('/api/orders/queue').expect(200);
    assert.ok(res.body.length > 0);
  });

  test('ลูกค้าเปลี่ยนเป็น ready เองไม่ได้ → 403 แต่ยกเลิกของตัวเองได้', async () => {
    const alice = await newCustomer(ctx.app);
    const { id } = (await alice.post('/api/orders').send(validOrder())).body;
    await alice.patch(`/api/orders/${id}`).send({ status: 'ready' }).expect(403);
    const res = await alice.patch(`/api/orders/${id}`).send({ status: 'cancelled' }).expect(200);
    assert.equal(res.body.status, 'cancelled');
  });

  test('ผู้ใช้อื่นยกเลิกคำสั่งซื้อของคนอื่นไม่ได้ → 404', async () => {
    const alice = await newCustomer(ctx.app);
    const bob = await newCustomer(ctx.app);
    const { id } = (await alice.post('/api/orders').send(validOrder())).body;
    await bob.patch(`/api/orders/${id}`).send({ status: 'cancelled' }).expect(404);
  });

  test('พนักงาน: waiting → ready → picked_up และย้อนกลับไม่ได้ (409)', async () => {
    const alice = await newCustomer(ctx.app);
    const staff = await staffAgent(ctx.app);
    const { id } = (await alice.post('/api/orders').send(validOrder())).body;

    await staff.patch(`/api/orders/${id}`).send({ status: 'ready' }).expect(200);
    await staff.patch(`/api/orders/${id}`).send({ status: 'picked_up' }).expect(200);
    await staff.patch(`/api/orders/${id}`).send({ status: 'waiting' }).expect(409);
  });

  test('สถานะที่ไม่รู้จัก → 422', async () => {
    const staff = await staffAgent(ctx.app);
    await staff.patch('/api/orders/1').send({ status: 'teleported' }).expect(422);
  });
});

test('คิวเต็ม → 409', async () => {
  const small = await createTestApp({ queueLimit: 2 });
  try {
    const alice = await newCustomer(small.app);
    await alice.post('/api/orders').send(validOrder()).expect(201);
    await alice.post('/api/orders').send(validOrder()).expect(201);
    const res = await alice.post('/api/orders').send(validOrder()).expect(409);
    assert.match(res.body.title, /คิวเต็ม/);
  } finally {
    await small.close();
  }
});
