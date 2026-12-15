// schema migration (บท 9): ไฟล์ .sql ในโฟลเดอร์ migrations/ คือ "ประวัติการเปลี่ยนโครงสร้างตาราง"
// รันตามลำดับชื่อไฟล์ (001_, 002_, ...) และจดไว้ในตาราง schema_migrations ว่ารันไฟล์ไหนไปแล้ว
// จึงรันซ้ำกี่ครั้งก็ได้ ไฟล์ที่เคยรันแล้วจะถูกข้าม
//
// กติกา: ไฟล์ที่ commit ไปแล้วห้ามแก้ ถ้าจะเปลี่ยนโครงสร้าง ให้เพิ่มไฟล์ใหม่ เช่น 002_add_xxx.sql

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIGRATIONS_DIR = fileURLToPath(new URL('./migrations/', import.meta.url));

export async function runMigrations(db, logger) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  const { rows } = await db.query('SELECT name FROM schema_migrations');
  const applied = new Set(rows.map((row) => row.name));

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
    // ทั้งไฟล์ + การจดชื่อ อยู่ในธุรกรรมเดียว: ถ้าพังกลางไฟล์ จะไม่เหลือตารางครึ่ง ๆ กลาง ๆ
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
    logger?.info('migration_applied', { file });
  }
}
