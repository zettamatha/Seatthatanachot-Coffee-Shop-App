// จุดเริ่มต้นของเซิร์ฟเวอร์: อ่านค่าตั้ง → ต่อฐานข้อมูล → migration → seed → เปิดพอร์ต

import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { createLogger } from './logger.js';
import { createPgDb, openDevPgliteWithRecovery } from './db/database.js';
import { runMigrations } from './db/migrate.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';

const config = loadConfig();
const logger = createLogger(config.logLevel);

let db;
if (config.databaseUrl) {
  db = createPgDb(config.databaseUrl);
} else {
  const dataDir = fileURLToPath(new URL('../.pgdata', import.meta.url));
  db = await openDevPgliteWithRecovery(dataDir, logger);
  logger.warn('using_pglite', { dataDir, hint: 'ตั้ง DATABASE_URL ใน .env เพื่อใช้ PostgreSQL จริง' });
}

await runMigrations(db, logger);
await seed(db, config, logger);

const app = createApp({ db, config, logger });
const server = app.listen(config.port, () => {
  logger.info('server_started', { port: config.port, database: db.kind });
});

// graceful shutdown (บท 12): เมื่อถูกสั่งปิด (เช่น กด Ctrl+C หรือระบบสั่ง SIGTERM)
// หยุดรับคำขอใหม่ → รอคำขอที่ค้างอยู่ให้เสร็จ → ปิดฐานข้อมูล → ออก
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('shutdown_started', { signal });
  server.close(async () => {
    await db.close();
    logger.info('shutdown_complete');
    process.exit(0);
  });
  // การเชื่อมต่อที่ว่างอยู่ (keep-alive ของเบราว์เซอร์ที่ polling) ไม่ต้องรอ ปิดได้เลย
  // ไม่งั้น server.close จะรอนานจน Windows บังคับปิดก่อนได้ปิดฐานข้อมูล
  server.closeIdleConnections();
  // ถ้า 4 วินาทียังไม่เสร็จ บังคับปิด (Windows ให้เวลาราว 5 วินาทีหลังกดปิดหน้าต่าง)
  setTimeout(() => process.exit(1), 4_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT')); // กด Ctrl+C
// Windows: กดปุ่ม X ปิดหน้าต่างเทอร์มินัล = SIGHUP, กด Ctrl+Break = SIGBREAK
// ถ้าไม่ดักไว้ โปรเซสจะถูกตัดทันที ไฟล์ฐานข้อมูล PGlite อาจเสีย (เคยเกิดแล้ว)
process.on('SIGHUP', () => shutdown('SIGHUP'));
if (process.platform === 'win32') process.on('SIGBREAK', () => shutdown('SIGBREAK'));
