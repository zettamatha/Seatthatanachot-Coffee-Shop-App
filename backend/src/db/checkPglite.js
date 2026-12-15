// โปรเซสลูกที่ใช้ตรวจว่าฐานข้อมูลทดลอง (PGlite) ยังเปิดได้ไหม — ใช้โดย openDevPgliteWithRecovery
// รัน: node src/db/checkPglite.js <โฟลเดอร์ฐานข้อมูล>
// เปิดได้ = จบด้วยรหัส 0, เปิดไม่ได้ = พิมพ์สาเหตุบรรทัดสุดท้าย แล้วจบด้วยรหัส 1

import { createPgliteDb } from './database.js';

try {
  const db = await createPgliteDb(process.argv[2]);
  await db.query('SELECT 1');
  await db.close(); // ปิดอย่างถูกวิธี ไม่ทิ้งไฟล์ค้าง
  process.exit(0);
} catch (error) {
  console.log(error.message);
  process.exit(1);
}
