// เครื่องมือช่วยเทสต์: สร้างแอปที่ต่อกับ "ฐานข้อมูลทดสอบแยก" ทุกครั้ง
// ใช้ PGlite (PostgreSQL ตัวจริงที่รันในหน่วยความจำ) ไม่ใช่ mock
// SQL, constraint, ธุรกรรม จึงถูกทดสอบจริง และไม่ยุ่งกับฐานข้อมูลที่ใช้พัฒนา

import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';
import { createPgliteDb } from '../src/db/database.js';
import { runMigrations } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';

export const STAFF = { email: 'staff@test.local', password: 'staff-password-123' };
export const PASSWORD = 'password-123';

export async function createTestApp(overrides = {}) {
  const db = await createPgliteDb(); // ไม่ใส่โฟลเดอร์ = อยู่ในหน่วยความจำ ปิดแล้วหาย
  const config = {
    ...loadConfig({ NODE_ENV: 'test' }),
    loginRateLimit: 1000,
    staffEmail: STAFF.email,
    staffPassword: STAFF.password,
    ...overrides,
  };
  await runMigrations(db);
  await seed(db, config);
  const app = createApp({ db, config, logger: createLogger('silent') });
  return { app, db, close: () => db.close() };
}

let counter = 0;

/** สมัครลูกค้าใหม่ แล้วคืน agent ที่ถือคุกกีเซสชันไว้ (เหมือนเบราว์เซอร์ที่ล็อกอินแล้ว) */
export async function newCustomer(app, displayName = 'ลูกค้าทดสอบ') {
  counter += 1;
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ email: `customer${counter}@test.local`, password: PASSWORD, displayName });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${res.text}`);
  return agent;
}

export async function staffAgent(app) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send(STAFF);
  if (res.status !== 200) throw new Error(`staff login failed: ${res.status}`);
  return agent;
}

export const validOrder = (overrides = {}) => ({
  drinkId: 2,
  customer: 'พลอย',
  sweetness: 50,
  note: 'น้ำแข็งน้อย',
  ...overrides,
});
