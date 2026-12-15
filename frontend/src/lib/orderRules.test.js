// เทสต์กติกาคำสั่งซื้อฝั่งหน้าเว็บ ใช้ชุดกรณีเดียวกับ backend/test/orderRules.test.js
// ถ้าใครแก้กติกาฝั่งเดียวแล้วลืมอีกฝั่ง เทสต์ฝั่งที่ลืมจะพัง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateOrder } from './orderRules.js';

const base = { drinkId: 1, customer: 'พลอย', sweetness: 50, note: '' };
const errorsOf = (changes) => validateOrder({ ...base, ...changes });

test('ข้อมูลถูกต้อง → ไม่มีข้อผิดพลาด', () => {
  assert.deepEqual(validateOrder(base), {});
});

test('ชื่อผู้รับ: ขอบเขต 1–40 ตัวอักษร', () => {
  assert.equal(errorsOf({ customer: 'ก'.repeat(40) }).customer, undefined);
  assert.ok(errorsOf({ customer: 'ก'.repeat(41) }).customer);
  assert.ok(errorsOf({ customer: '   ' }).customer);
});

test('ความหวาน: รับเฉพาะ 0, 25, 50, 75, 100', () => {
  for (const ok of [0, 25, 50, 75, 100]) assert.equal(errorsOf({ sweetness: ok }).sweetness, undefined);
  for (const bad of [-25, 30, 101, '50']) assert.ok(errorsOf({ sweetness: bad }).sweetness);
});

test('หมายเหตุ: ไม่เกิน 100 ตัวอักษร', () => {
  assert.equal(errorsOf({ note: 'x'.repeat(100) }).note, undefined);
  assert.ok(errorsOf({ note: 'x'.repeat(101) }).note);
});
