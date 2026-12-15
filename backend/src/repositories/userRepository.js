const PUBLIC_USER_COLUMNS = 'u.id, u.email, u.display_name AS "displayName", u.role';

// คืน password_hash ด้วย ใช้เฉพาะตอนล็อกอิน ห้ามส่งออกไปให้ผู้ใช้
export async function findUserByEmail(db, email) {
  const { rows } = await db.query(
    `SELECT ${PUBLIC_USER_COLUMNS}, u.password_hash AS "passwordHash"
       FROM users u WHERE u.email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

export async function createUser(db, { email, passwordHash, displayName }) {
  // role ไม่ได้รับมาจากผู้ใช้ ใช้ค่า default 'customer' ของตารางเสมอ
  const { rows } = await db.query(
    `INSERT INTO users (email, password_hash, display_name)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING
     RETURNING id, email, display_name AS "displayName", role`,
    [email, passwordHash, displayName],
  );
  return rows[0] ?? null; // null = อีเมลนี้มีคนใช้แล้ว
}

export async function createSession(db, { tokenHash, userId, expiresAt }) {
  await db.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
    [tokenHash, userId, expiresAt.toISOString()],
  );
}

export async function findUserBySessionHash(db, tokenHash) {
  const { rows } = await db.query(
    `SELECT ${PUBLIC_USER_COLUMNS}
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function deleteSession(db, tokenHash) {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}
