import { Router } from 'express';

// liveness vs readiness (บท 12)
//   /api/health : "โปรเซสยังมีชีวิตไหม" ไม่แตะฐานข้อมูล ตอบเร็วเสมอ
//   /api/ready  : "พร้อมรับลูกค้าไหม" ต้องคุยกับฐานข้อมูลได้ด้วย
export function healthRouter({ db }) {
  const router = Router();

  router.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/ready', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'database_unavailable' });
    }
  });

  return router;
}
