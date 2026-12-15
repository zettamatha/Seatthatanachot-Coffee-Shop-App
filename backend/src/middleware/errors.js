import { HttpError, notFound } from '../errors.js';

export function notFoundHandler(req, res, next) {
  next(notFound('ไม่พบเส้นทางนี้'));
}

// ตัวจัดการข้อผิดพลาดกลาง (Express 5): ทุก throw ทุก Promise ที่ reject มาจบที่นี่
// ผลลัพธ์รูปแบบเดียวกันเสมอ = problem details (RFC 9457)
export function errorHandler(logger) {
  // Express รู้ว่าเป็นตัวจัดการข้อผิดพลาดเพราะมี 4 พารามิเตอร์ ห้ามตัด next ทิ้ง
  return (err, req, res, next) => {
    let status = 500;
    let title = 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์';
    let errors;

    if (err instanceof HttpError) {
      ({ status, title, errors } = err);
    } else if (err.type === 'entity.parse.failed') {
      status = 400;
      title = 'เนื้อหาไม่ใช่ JSON ที่ถูกต้อง';
    } else if (err.type === 'entity.too.large') {
      status = 413;
      title = 'เนื้อหาคำขอใหญ่เกินไป';
    } else if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
      status = err.status; // ข้อผิดพลาด 4xx จากไลบรารี
      title = 'คำขอไม่ถูกต้อง';
    } else {
      // ข้อผิดพลาดที่ไม่คาดคิด: บันทึกรายละเอียดลง log แต่ "ไม่" ส่งให้ผู้ใช้
      // (stack trace บอกโครงสร้างระบบ เป็นประโยชน์กับคนร้าย)
      logger.error('unhandled_error', { requestId: req.id, message: err.message, stack: err.stack });
    }

    if (res.headersSent) return next(err);

    const body = { type: 'about:blank', title, status, requestId: req.id };
    if (errors) body.errors = errors;
    res.status(status).type('application/problem+json').json(body);
  };
}
