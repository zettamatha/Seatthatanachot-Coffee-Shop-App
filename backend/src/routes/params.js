import { notFound, validationFailed } from '../errors.js';

/** แปลง :id ใน URL เป็นจำนวนเต็มบวก ถ้าไม่ใช่ (เช่น /orders/abc) ตอบ 404 */
export function parseId(value) {
  const id = Number(value);
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
    throw notFound();
  }
  return id;
}

/** ตรวจ query ของหน้ารายการ: ?q=&limit=&offset= */
export function parseListQuery(query) {
  const errors = {};
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  if (q.length > 50) errors.q = 'คำค้นยาวได้ไม่เกิน 50 ตัวอักษร';

  const limit = query.limit === undefined ? 50 : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) errors.limit = 'limit ต้องเป็น 1–50';

  const offset = query.offset === undefined ? 0 : Number(query.offset);
  if (!Number.isInteger(offset) || offset < 0 || offset > 10000) errors.offset = 'offset ต้องเป็น 0–10000';

  if (Object.keys(errors).length > 0) throw validationFailed(errors);
  return { q, limit, offset };
}
