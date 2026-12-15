import { forbidden, unauthorized } from '../errors.js';
import { SESSION_TTL_MS, findUserByToken } from '../services/authService.js';

export const SESSION_COOKIE = 'ccq_session';

// authentication: "คนนี้เป็นใคร" อ่านโทเคนจากคุกกี แล้วหาผู้ใช้
// ถ้าไม่มีหรือหมดอายุ req.user = null (ยังไม่ปฏิเสธ ปล่อยให้เส้นทางตัดสินเอง)
export function loadSession(db) {
  return async (req, res, next) => {
    req.user = null;
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === 'string' && token.length > 0) {
      req.user = await findUserByToken(db, token);
    }
    next();
  };
}

// authorization: "คนนี้ทำสิ่งนี้ได้ไหม"
export function requireAuth(req, res, next) {
  if (!req.user) throw unauthorized();
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) throw unauthorized();
    if (req.user.role !== role) throw forbidden();
    next();
  };
}

export function setSessionCookie(res, token, config) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript ในหน้าเว็บอ่านคุกกีนี้ไม่ได้ → ถ้าโดน XSS ก็ขโมยโทเคนไม่ได้
    secure: config.isProduction, // ส่งผ่าน HTTPS เท่านั้น (ตอนพัฒนาใช้ http จึงปิดไว้)
    sameSite: 'lax', // เว็บอื่นส่ง POST มาพร้อมคุกกีนี้ไม่ได้ → ลดความเสี่ยง CSRF
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res, config) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: config.isProduction, sameSite: 'lax', path: '/' });
}
