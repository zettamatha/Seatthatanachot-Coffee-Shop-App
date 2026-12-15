// ข้อผิดพลาดที่ "ตั้งใจ" ตอบกลับผู้ใช้ พร้อมรหัสสถานะ HTTP
// โค้ดส่วนไหนก็ throw ได้ แล้ว errorHandler จะแปลงเป็น problem details ให้เอง

export class HttpError extends Error {
  constructor(status, title, errors) {
    super(title);
    this.name = 'HttpError';
    this.status = status;
    this.title = title;
    this.errors = errors; // ข้อผิดพลาดรายช่อง (ถ้ามี)
  }
}

export const validationFailed = (errors) => new HttpError(422, 'ข้อมูลไม่ถูกต้อง', errors);
export const unauthorized = (title = 'กรุณาเข้าสู่ระบบ') => new HttpError(401, title);
export const forbidden = (title = 'คุณไม่มีสิทธิ์ทำรายการนี้') => new HttpError(403, title);
export const notFound = (title = 'ไม่พบข้อมูล') => new HttpError(404, title);
export const conflict = (title) => new HttpError(409, title);
