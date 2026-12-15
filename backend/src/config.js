// อ่านค่าตั้งจาก environment variables ที่เดียว (บท 12: แยกค่ากำหนดออกจากโค้ด)
// ค่าลับ (รหัสผ่านฐานข้อมูล ฯลฯ) มาจากไฟล์ .env หรือจากระบบที่รันแอป ไม่ได้เขียนไว้ในโค้ด

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND_DIR = fileURLToPath(new URL('..', import.meta.url));

export function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';

  const config = {
    isProduction,
    port: Number(env.PORT ?? 3000),
    // ไม่ตั้ง DATABASE_URL = ใช้ PGlite (PostgreSQL ในไฟล์) สำหรับพัฒนาในเครื่อง
    databaseUrl: env.DATABASE_URL || null,
    queueLimit: Number(env.QUEUE_LIMIT ?? 20),
    loginRateLimit: Number(env.LOGIN_RATE_LIMIT ?? 10),
    logLevel: env.LOG_LEVEL ?? 'info',
    // โฟลเดอร์ไฟล์หน้าเว็บที่ build แล้ว (ใช้ตอน npm start) นับจากโฟลเดอร์ backend/
    staticDir: env.STATIC_DIR ? resolve(BACKEND_DIR, env.STATIC_DIR) : null,
    // บัญชีพนักงานเริ่มต้น สร้างตอนเปิดเซิร์ฟเวอร์ถ้าตั้งไว้
    staffEmail: env.SEED_STAFF_EMAIL || null,
    staffPassword: env.SEED_STAFF_PASSWORD || null,
  };

  // ล้มให้เร็ว (fail fast): ถ้าตั้งค่าผิด ให้หยุดตั้งแต่เปิดเครื่อง ดีกว่าไปพังตอนลูกค้าใช้งาน
  if (isProduction && !config.databaseUrl) {
    throw new Error('ต้องตั้งค่า DATABASE_URL เมื่อรันแบบ production');
  }
  if (!Number.isInteger(config.queueLimit) || config.queueLimit < 1) {
    throw new Error('QUEUE_LIMIT ต้องเป็นจำนวนเต็มบวก');
  }
  return config;
}
