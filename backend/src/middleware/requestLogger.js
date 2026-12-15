import { randomUUID } from 'node:crypto';

// ติดหมายเลขประจำคำขอ (requestId) แล้ว log 1 บรรทัดเมื่อตอบเสร็จ
// ผู้ใช้แจ้งปัญหาพร้อม requestId (อยู่ในข้อความผิดพลาด) เราก็ค้น log เจอทันที
export function requestLogger(logger) {
  return (req, res, next) => {
    req.id = randomUUID();
    res.setHeader('X-Request-Id', req.id);
    const startedAt = performance.now();

    res.on('finish', () => {
      logger.info('http_request', {
        requestId: req.id,
        method: req.method,
        path: req.path, // ไม่รวม query string: กันข้อมูลที่ผู้ใช้พิมพ์หลุดลง log
        status: res.statusCode,
        durationMs: Math.round(performance.now() - startedAt),
        userId: req.user?.id ?? null,
      });
    });

    next(); // ทางออกของมิดเดิลแวร์: ส่งต่อให้ตัวถัดไป
  };
}
