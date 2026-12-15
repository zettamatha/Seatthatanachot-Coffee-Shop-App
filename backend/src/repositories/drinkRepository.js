// repository = ชั้นที่คุยกับฐานข้อมูล (บท 8–9)
// ไม่รู้จัก HTTP (ไม่มี req/res) รู้แค่ว่าจะอ่าน/เขียนตารางอย่างไร
// ทุกคิวรีใช้ $1, $2 (คิวรีแบบมีพารามิเตอร์) ห้ามเอาข้อความจากผู้ใช้ไปต่อเป็น SQL เด็ดขาด

const DRINK_COLUMNS = 'id, sku, name, description, price';

// ใน LIKE ตัว % และ _ มีความหมายพิเศษ (ตรงกับอะไรก็ได้) ต้อง escape ก่อน
// ไม่งั้นผู้ใช้ค้น "%" แล้วจะได้ทุกรายการ
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function listDrinks(db, { q, limit, offset }) {
  const pattern = q ? `%${escapeLike(q)}%` : null;
  const { rows } = await db.query(
    `SELECT ${DRINK_COLUMNS}
       FROM drinks
      WHERE is_available
        AND ($1::text IS NULL OR name ILIKE $1 OR sku ILIKE $1)
      ORDER BY id
      LIMIT $2 OFFSET $3`,
    [pattern, limit, offset],
  );
  return rows;
}

export async function findDrinkById(db, id) {
  const { rows } = await db.query(
    `SELECT ${DRINK_COLUMNS} FROM drinks WHERE id = $1 AND is_available`,
    [id],
  );
  return rows[0] ?? null;
}
