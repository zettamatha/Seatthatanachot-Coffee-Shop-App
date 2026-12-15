// ทดสอบการกู้ฐานข้อมูลทดลอง (PGlite) ที่ไฟล์เสีย: ต้องย้ายของเดิมไปเก็บ ไม่ลบ แล้วเปิดฐานข้อมูลใหม่ได้
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDevPgliteWithRecovery } from '../src/db/database.js';

test('ฐานข้อมูลทดลองเสีย → ย้ายไปเก็บ แล้วสร้างใหม่ที่ใช้งานได้', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ccq-recovery-'));
  const dataDir = join(root, '.pgdata');
  try {
    // จำลองโฟลเดอร์ฐานข้อมูลที่เสีย: มีไฟล์แต่เนื้อในใช้ไม่ได้
    mkdirSync(dataDir);
    writeFileSync(join(dataDir, 'PG_VERSION'), 'ไม่ใช่ไฟล์ฐานข้อมูล\n');
    mkdirSync(join(dataDir, 'global'));
    writeFileSync(join(dataDir, 'global', 'pg_control'), 'เสีย');

    const logs = [];
    const logger = { error: (event, data) => logs.push({ event, ...data }) };
    const db = await openDevPgliteWithRecovery(dataDir, logger);
    try {
      const { rows } = await db.query('SELECT 1 + 1 AS n');
      assert.equal(rows[0].n, 2); // ฐานข้อมูลใหม่ใช้งานได้
    } finally {
      await db.close();
    }

    assert.equal(logs.length, 1);
    assert.equal(logs[0].event, 'pglite_recovered');
    const kept = readdirSync(root).filter((name) => name.startsWith('.pgdata-broken-'));
    assert.equal(kept.length, 1); // ของเดิมยังอยู่ ไม่ได้ลบ
    assert.ok(existsSync(join(root, kept[0], 'PG_VERSION')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('ฐานข้อมูลปกติ → เปิดได้เลย ไม่ย้ายอะไร', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ccq-recovery-'));
  const dataDir = join(root, '.pgdata');
  try {
    const logs = [];
    const logger = { error: (event) => logs.push(event) };
    const first = await openDevPgliteWithRecovery(dataDir, logger);
    await first.exec('CREATE TABLE t (x int); INSERT INTO t VALUES (7);');
    await first.close(); // ปิดอย่างถูกวิธี

    const again = await openDevPgliteWithRecovery(dataDir, logger);
    try {
      const { rows } = await again.query('SELECT x FROM t');
      assert.equal(rows[0].x, 7); // ข้อมูลเดิมยังอยู่
    } finally {
      await again.close();
    }
    assert.deepEqual(logs, []);
    assert.deepEqual(readdirSync(root), ['.pgdata']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
