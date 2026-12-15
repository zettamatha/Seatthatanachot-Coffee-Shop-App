// ตัวเชื่อมฐานข้อมูล: ห่อ "pg" (PostgreSQL จริง) และ "PGlite" (PostgreSQL ในไฟล์)
// ให้หน้าตาเหมือนกัน โค้ดส่วนอื่นจึงไม่ต้องรู้ว่าใช้ตัวไหนอยู่
//
//   db.query(sql, params)  → { rows }   คิวรีแบบมีพารามิเตอร์ $1, $2, ...
//   db.exec(sql)                         รันหลายคำสั่งติดกัน (ใช้กับไฟล์ migration)
//   db.transaction(async (tx) => ...)    ทุกคำสั่งข้างในสำเร็จทั้งหมด หรือยกเลิกทั้งหมด
//   db.close()

import { spawnSync } from 'node:child_process';
import { existsSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export function createPgDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 10 });

  return {
    kind: 'postgres',
    query: (text, params) => pool.query(text, params),
    exec: (text) => pool.query(text),
    async transaction(work) {
      // ธุรกรรมต้องใช้ "การเชื่อมต่อเดียวกัน" ตลอด จึงยืม client หนึ่งตัวจาก pool
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await work({
          query: (text, params) => client.query(text, params),
          exec: (text) => client.query(text),
        });
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK'); // มีอะไรพัง ยกเลิกทุกอย่างที่ทำไปในธุรกรรมนี้
        throw error;
      } finally {
        client.release(); // คืน client ให้ pool เสมอ ไม่ว่าสำเร็จหรือพัง
      }
    },
    close: () => pool.end(),
  };
}

/** dataDir = โฟลเดอร์เก็บข้อมูล; ไม่ใส่ = เก็บในหน่วยความจำ (ใช้กับเทสต์) */
export async function createPgliteDb(dataDir) {
  // import แบบไดนามิก: ถ้าใช้ PostgreSQL จริง (มี DATABASE_URL) จะไม่โหลด PGlite เลย
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = new PGlite(dataDir);
  await lite.waitReady;

  return {
    kind: 'pglite',
    query: (text, params) => lite.query(text, params),
    exec: (text) => lite.exec(text),
    transaction: (work) =>
      lite.transaction((tx) =>
        work({
          query: (text, params) => tx.query(text, params),
          exec: (text) => tx.exec(text),
        }),
      ),
    close: () => lite.close(),
  };
}

/**
 * เปิด PGlite ตอนพัฒนา ถ้าไฟล์ฐานข้อมูลเสียจนเปิดไม่ได้ ให้ย้ายโฟลเดอร์เดิมไปเก็บไว้ (ไม่ลบ) แล้วสร้างใหม่
 *
 * เกิดขึ้นได้เมื่อเซิร์ฟเวอร์ถูกปิดกลางคันระหว่างเขียนไฟล์ (ดูเหตุขัดข้องในเอกสารระบบ หัวข้อ 7)
 * ใช้เฉพาะฐานข้อมูลทดลองในเครื่อง ตอนใช้งานจริงต้องตั้ง DATABASE_URL ซึ่งไม่ผ่านฟังก์ชันนี้
 * และถ้าเปิดไม่ได้จะหยุดทันที (fail fast) ไม่สร้างฐานข้อมูลใหม่ทับให้เอง
 *
 * ทำไมลองเปิดใน "โปรเซสแยก": ถ้า PGlite เปิดไม่สำเร็จ มันยังถือไฟล์ในโฟลเดอร์ค้างไว้
 * และบน Windows ย้ายโฟลเดอร์ที่มีไฟล์เปิดค้างไม่ได้ (EPERM) ให้โปรเซสลูกลองเปิดแทน
 * พอโปรเซสลูกจบ ระบบปฏิบัติการคืนไฟล์ทั้งหมดให้ เราจึงย้ายโฟลเดอร์ได้
 */
export async function openDevPgliteWithRecovery(dataDir, logger) {
  if (existsSync(dataDir)) {
    const probe = spawnSync(process.execPath, [CHECK_SCRIPT, dataDir], { encoding: 'utf8', timeout: 60_000 });
    if (probe.status !== 0) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const brokenDir = `${dataDir}-broken-${stamp}`;
      renameSync(dataDir, brokenDir);
      logger?.error('pglite_recovered', {
        error: lastLine(probe.stdout) || `ตรวจฐานข้อมูลไม่ผ่าน (exit ${probe.status})`,
        movedTo: brokenDir,
        hint: 'ฐานข้อมูลทดลองเปิดไม่ได้ จึงย้ายไปเก็บแล้วสร้างใหม่ ข้อมูลทดสอบเดิมอยู่ในโฟลเดอร์ movedTo',
      });
    }
  }
  return createPgliteDb(dataDir);
}

const CHECK_SCRIPT = fileURLToPath(new URL('./checkPglite.js', import.meta.url));
const lastLine = (text = '') => text.trim().split(/\r?\n/).at(-1) ?? '';
