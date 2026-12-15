// ฟังก์ชันทุกตัวรับ db เป็นตัวแรก ซึ่งจะเป็น db ปกติ หรือ tx (ธุรกรรม) ก็ได้
// service จึงเรียกหลายฟังก์ชันภายในธุรกรรมเดียวกันได้

// แปลงชื่อคอลัมน์ snake_case ของ SQL เป็น camelCase ของ JavaScript
const ORDER_COLUMNS = `
  o.id, o.drink_id AS "drinkId", d.name AS "drinkName", o.user_id AS "userId",
  o.queue_number AS "queueNumber", o.customer, o.sweetness, o.note, o.status,
  o.price, o.created_at AS "createdAt"`;

export async function countWaitingOrders(db) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM orders WHERE status = 'waiting'`,
  );
  return rows[0].n;
}

// หมายเลขคิวเริ่มที่ 1 ใหม่ทุกวัน
export async function nextQueueNumber(db) {
  const { rows } = await db.query(
    `SELECT COALESCE(MAX(queue_number), 0) + 1 AS n
       FROM orders
      WHERE created_at >= date_trunc('day', now())`,
  );
  return rows[0].n;
}

export async function insertOrder(db, order) {
  const { rows } = await db.query(
    `INSERT INTO orders (drink_id, user_id, queue_number, customer, sweetness, note, price, idempotency_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      order.drinkId, order.userId, order.queueNumber, order.customer,
      order.sweetness, order.note, order.price, order.idempotencyKey ?? null,
    ],
  );
  return findOrderById(db, rows[0].id);
}

// หาคำสั่งซื้อที่ผู้ใช้คนนี้เคยสร้างด้วย Idempotency-Key นี้ (ไม่มี = null)
export async function findOrderByIdempotencyKey(db, userId, key) {
  const { rows } = await db.query(
    `SELECT ${ORDER_COLUMNS}
       FROM orders o JOIN drinks d ON d.id = o.drink_id
      WHERE o.user_id = $1 AND o.idempotency_key = $2`,
    [userId, key],
  );
  return rows[0] ?? null;
}

export async function findOrderById(db, id) {
  const { rows } = await db.query(
    `SELECT ${ORDER_COLUMNS}
       FROM orders o JOIN drinks d ON d.id = o.drink_id
      WHERE o.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function listOrdersByUser(db, userId) {
  const { rows } = await db.query(
    `SELECT ${ORDER_COLUMNS}
       FROM orders o JOIN drinks d ON d.id = o.drink_id
      WHERE o.user_id = $1
      ORDER BY o.created_at DESC
      LIMIT 50`,
    [userId],
  );
  return rows;
}

export async function listActiveQueue(db) {
  const { rows } = await db.query(
    `SELECT ${ORDER_COLUMNS}
       FROM orders o JOIN drinks d ON d.id = o.drink_id
      WHERE o.status IN ('waiting', 'ready')
      ORDER BY o.created_at
      LIMIT 100`,
  );
  return rows;
}

// เปลี่ยนสถานะ "เฉพาะเมื่อสถานะปัจจุบันยังเป็น fromStatus"
// ถ้าพนักงานสองคนกดพร้อมกัน คนที่สองจะได้ null (ไม่มีแถวถูกแก้) แทนที่จะทับกัน
export async function updateOrderStatus(db, id, fromStatus, toStatus) {
  const { rows } = await db.query(
    `UPDATE orders SET status = $3 WHERE id = $1 AND status = $2 RETURNING id`,
    [id, fromStatus, toStatus],
  );
  return rows.length === 0 ? null : findOrderById(db, id);
}
