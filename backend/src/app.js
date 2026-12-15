// ประกอบแอป Express: ลำดับของ app.use() คือลำดับที่คำขอเดินผ่าน (บท 8)
//
//   คำขอ → helmet → requestLogger → express.json → cookieParser → loadSession
//        → router ตามเส้นทาง → (validator → service → repository)
//        → ถ้าไม่มีเส้นทางไหนรับ: notFoundHandler → errorHandler → คำตอบ
//
// createApp รับ db และ config เข้ามา (ไม่สร้างเอง) เทสต์จึงส่งฐานข้อมูลทดสอบเข้ามาแทนได้

import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { requestLogger } from './middleware/requestLogger.js';
import { loadSession } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { drinksRouter } from './routes/drinks.js';
import { ordersRouter } from './routes/orders.js';

export function createApp({ db, config, logger }) {
  const app = express();

  // ส่วนหัวด้านความปลอดภัย เช่น Content-Security-Policy, ซ่อน X-Powered-By
  // ปิด upgrade-insecure-requests ไว้ เพราะตอนซ้อม deploy เปิดผ่าน http://localhost:3000 (ยังไม่มี HTTPS)
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(requestLogger(logger));
  app.use(express.json({ limit: '10kb' })); // อ่าน JSON และจำกัดขนาด กันคนส่งก้อนใหญ่มาถล่ม
  app.use(cookieParser());
  app.use(loadSession(db));

  app.use('/api', healthRouter({ db }));
  app.use('/api/auth', authRouter({ db, config }));
  app.use('/api/drinks', drinksRouter({ db }));
  app.use('/api/orders', ordersRouter({ db, config }));
  app.use('/api', notFoundHandler);

  // ตอนรันแบบใช้งานจริง (npm start): Express เสิร์ฟไฟล์หน้าเว็บที่ build แล้วด้วย
  // หน้าเว็บกับ API จึงอยู่ origin เดียวกัน ไม่ต้องตั้ง CORS
  if (config.staticDir) {
    app.use(express.static(config.staticDir));
  }

  app.use(errorHandler(logger));
  return app;
}
