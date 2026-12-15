// กติกาของคำสั่งซื้อ (บท 3)
// เป็น "ฟังก์ชันบริสุทธิ์" คือรับข้อมูลเข้า คืนผลลัพธ์ ไม่ยุ่งกับหน้าจอหรือเครือข่าย
// จึงนำไปใช้ซ้ำได้ทั้งในฟอร์มและใน API จำลอง และเขียนเทสต์ได้ง่าย

export const SWEETNESS_LEVELS = [0, 25, 50, 75, 100];
export const CUSTOMER_MAX = 40;
export const NOTE_MAX = 100;

/**
 * ตรวจคำสั่งซื้อ แล้วคืนออบเจ็กต์ข้อผิดพลาดรายช่อง
 * ถ้าคืน {} (ไม่มีคีย์เลย) แปลว่าข้อมูลผ่านกติกาทั้งหมด
 *
 * @param {{ drinkId: unknown, customer: unknown, sweetness: unknown, note?: unknown }} input
 * @returns {Record<string, string>}
 */
export function validateOrder(input) {
  const errors = {};

  if (!Number.isInteger(input.drinkId) || input.drinkId <= 0) {
    errors.drinkId = 'กรุณาเลือกเครื่องดื่ม';
  }

  const customer = typeof input.customer === 'string' ? input.customer.trim() : '';
  if (customer === '') {
    errors.customer = 'กรุณากรอกชื่อผู้รับ';
  } else if (customer.length > CUSTOMER_MAX) {
    errors.customer = `ชื่อผู้รับยาวได้ไม่เกิน ${CUSTOMER_MAX} ตัวอักษร`;
  }

  if (!SWEETNESS_LEVELS.includes(input.sweetness)) {
    errors.sweetness = `ระดับความหวานต้องเป็น ${SWEETNESS_LEVELS.join(', ')} เท่านั้น`;
  }

  const note = input.note ?? '';
  if (typeof note !== 'string') {
    errors.note = 'หมายเหตุต้องเป็นข้อความ';
  } else if (note.length > NOTE_MAX) {
    errors.note = `หมายเหตุยาวได้ไม่เกิน ${NOTE_MAX} ตัวอักษร`;
  }

  return errors;
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}
