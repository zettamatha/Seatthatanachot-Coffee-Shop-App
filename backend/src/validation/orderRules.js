// กติกาคำสั่งซื้อฝั่งเซิร์ฟเวอร์ (ชุดเดียวกับ frontend/src/lib/orderRules.js)
//
// ทำไมต้องมีสองชุด? การตรวจในเบราว์เซอร์ผู้ใช้ข้ามได้ (เช่นยิง curl ตรง ๆ)
// เซิร์ฟเวอร์จึงต้องตรวจเองเสมอ นี่คือชั้นที่เชื่อถือได้จริง
// ถ้าแก้กติกา ต้องแก้ทั้งสองไฟล์ และเทสต์ทั้งสองฝั่งจะช่วยจับถ้าลืม

export const SWEETNESS_LEVELS = [0, 25, 50, 75, 100];
export const CUSTOMER_MAX = 40;
export const NOTE_MAX = 100;
export const ORDER_STATUSES = ['waiting', 'ready', 'picked_up', 'cancelled'];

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
  } else if (note.trim().length > NOTE_MAX) {
    errors.note = `หมายเหตุยาวได้ไม่เกิน ${NOTE_MAX} ตัวอักษร`;
  }

  return errors;
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}
