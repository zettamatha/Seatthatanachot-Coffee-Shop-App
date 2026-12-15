import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { HttpError, unauthorized } from '../errors.js';
import { SESSION_COOKIE, clearSessionCookie, setSessionCookie } from '../middleware/auth.js';
import { login, logout, register } from '../services/authService.js';

export function authRouter({ db, config }) {
  const router = Router();

  // จำกัดจำนวนครั้งที่ลองล็อกอิน กันการสุ่มเดารหัสผ่าน
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.loginRateLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new HttpError(429, 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่')),
  });

  router.post('/register', loginLimiter, async (req, res) => {
    const { user, token } = await register(db, req.body ?? {});
    setSessionCookie(res, token, config);
    res.status(201).json(user);
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const { user, token } = await login(db, req.body ?? {});
    setSessionCookie(res, token, config);
    res.json(user);
  });

  router.post('/logout', async (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) await logout(db, token); // ลบเซสชันที่เซิร์ฟเวอร์ด้วย ไม่ใช่แค่ลบคุกกี
    clearSessionCookie(res, config);
    res.status(204).end();
  });

  // GET /api/auth/me  "ตอนนี้ฉันล็อกอินเป็นใคร"
  router.get('/me', (req, res) => {
    if (!req.user) throw unauthorized();
    res.set('Cache-Control', 'private, no-store');
    res.json(req.user);
  });

  return router;
}
