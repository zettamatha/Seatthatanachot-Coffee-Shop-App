// วัดความเร็วของ GET /api/drinks (บท 14: วัดค่าฐาน → เทียบงบประมาณ → วัดซ้ำด้วยเงื่อนไขเดิม)
//
// รัน: npm --prefix backend run bench
//
// เงื่อนไขการวัด (ต้องเหมือนเดิมทุกครั้ง ถึงจะเทียบกันได้):
//   - ฐานข้อมูล PGlite ในหน่วยความจำ + เมนูตั้งต้น 8 รายการ (ไม่แตะ .pgdata ที่ใช้พัฒนา)
//   - เซิร์ฟเวอร์เปิดบนพอร์ตสุ่ม ในเครื่องเดียวกัน (ไม่มีเวลาเดินทางของเครือข่ายจริง)
//   - อุ่นเครื่อง 50 คำขอ (ไม่นับ) แล้ววัด 500 คำขอ ส่งพร้อมกันทีละ 10
//
// งบประมาณของหน้าเมนู (จากหนังสือบท 14):
//   p95 < 400 ms, JSON ≤ 50 ระเบียน และ ≤ 100 KB

import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';
import { createPgliteDb } from '../src/db/database.js';
import { runMigrations } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';

const WARMUP = 50;
const REQUESTS = 500;
const CONCURRENCY = 10;
const BUDGET = { p95Ms: 400, maxRecords: 50, maxBytes: 100 * 1024 };

function percentile(sortedValues, p) {
  const index = Math.ceil((p / 100) * sortedValues.length) - 1;
  return sortedValues[Math.max(0, index)];
}

async function timedGet(url) {
  const start = performance.now();
  const response = await fetch(url);
  const body = await response.text();
  const ms = performance.now() - start;
  if (!response.ok) throw new Error(`ได้รหัส ${response.status} จาก ${url}`);
  return { ms, body };
}

async function runBatch(url, total) {
  const timings = [];
  let sent = 0;
  // ส่งพร้อมกันทีละ CONCURRENCY คำขอ จนครบ total
  async function worker() {
    while (sent < total) {
      sent += 1;
      timings.push((await timedGet(url)).ms);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return timings.sort((a, b) => a - b);
}

const db = await createPgliteDb(); // ไม่ใส่โฟลเดอร์ = อยู่ในหน่วยความจำ
await runMigrations(db);
await seed(db, loadConfig({ NODE_ENV: 'test' }));
const app = createApp({ db, config: loadConfig({ NODE_ENV: 'test' }), logger: createLogger('silent') });
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const url = `http://127.0.0.1:${server.address().port}/api/drinks`;

try {
  const { body } = await timedGet(url);
  const records = JSON.parse(body).length;
  const bytes = Buffer.byteLength(body);

  await runBatch(url, WARMUP);
  const timings = await runBatch(url, REQUESTS);

  const result = {
    endpoint: 'GET /api/drinks',
    requests: timings.length,
    concurrency: CONCURRENCY,
    p50Ms: Number(percentile(timings, 50).toFixed(1)),
    p95Ms: Number(percentile(timings, 95).toFixed(1)),
    maxMs: Number(timings.at(-1).toFixed(1)),
    records,
    bytes,
    node: process.version,
  };
  const checks = [
    ['p95 < 400 ms', result.p95Ms < BUDGET.p95Ms],
    ['JSON ≤ 50 ระเบียน', records <= BUDGET.maxRecords],
    ['JSON ≤ 100 KB', bytes <= BUDGET.maxBytes],
  ];

  console.log(JSON.stringify(result, null, 2));
  for (const [name, ok] of checks) console.log(`${ok ? 'ผ่าน' : 'ไม่ผ่าน'}  ${name}`);
  if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
} finally {
  server.close();
  await db.close();
}
