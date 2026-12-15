// unit test ของกติกาคำสั่งซื้อ: ใช้ equivalence class + ค่าขอบเขต (บท 11)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateOrder } from '../src/validation/orderRules.js';

const base = { drinkId: 1, customer: 'พลอย', sweetness: 50, note: '' };
const errorsOf = (changes) => validateOrder({ ...base, ...changes });

test('ข้อมูลถูกต้อง → ไม่มีข้อผิดพลาด', () => {
  assert.deepEqual(validateOrder(base), {});
});

test('ชื่อผู้รับ: ขอบเขต 1–40 ตัวอักษร', () => {
  assert.equal(errorsOf({ customer: 'ก' }).customer, undefined); // 1 = ผ่าน
  assert.equal(errorsOf({ customer: 'ก'.repeat(40) }).customer, undefined); // 40 = ผ่าน
  assert.ok(errorsOf({ customer: 'ก'.repeat(41) }).customer); // 41 = ไม่ผ่าน
  assert.ok(errorsOf({ customer: '' }).customer);
  assert.ok(errorsOf({ customer: '    ' }).customer); // มีแต่ช่องว่าง = ว่าง
  assert.ok(errorsOf({ customer: 123 }).customer); // ผิดชนิด
});

test('ความหวาน: รับเฉพาะ 0, 25, 50, 75, 100', () => {
  for (const ok of [0, 25, 50, 75, 100]) assert.equal(errorsOf({ sweetness: ok }).sweetness, undefined);
  for (const bad of [-25, 30, 101, 125, '50', null, 50.5]) assert.ok(errorsOf({ sweetness: bad }).sweetness, `ควรปฏิเสธ ${bad}`);
});

test('หมายเหตุ: ไม่บังคับ แต่ไม่เกิน 100 ตัวอักษร', () => {
  assert.equal(errorsOf({ note: undefined }).note, undefined);
  assert.equal(errorsOf({ note: 'x'.repeat(100) }).note, undefined);
  assert.ok(errorsOf({ note: 'x'.repeat(101) }).note);
  assert.ok(errorsOf({ note: 42 }).note);
});

test('drinkId: ต้องเป็นจำนวนเต็มบวก', () => {
  for (const bad of [0, -1, 1.5, '1', null, undefined]) assert.ok(errorsOf({ drinkId: bad }).drinkId, `ควรปฏิเสธ ${bad}`);
});
