// กติกาธุรกิจของคำสั่งซื้อ: สร้าง, ดู, เปลี่ยนสถานะ และ "ใครมีสิทธิ์ทำอะไร"

import { HttpError, conflict, forbidden, notFound, validationFailed } from '../errors.js';
import { ORDER_STATUSES, hasErrors, validateOrder } from '../validation/orderRules.js';
import { findDrinkById } from '../repositories/drinkRepository.js';
import {
  countWaitingOrders,
  findOrderById,
  findOrderByIdempotencyKey,
  insertOrder,
  listActiveQueue,
  listOrdersByUser,
  nextQueueNumber,
  updateOrderStatus,
} from '../repositories/orderRepository.js';

// หมายเลขล็อกของ PostgreSQL ที่ใช้กันไม่ให้สองคำขอออกเลขคิวพร้อมกัน
const QUEUE_LOCK_ID = 7201;

// สถานะเปลี่ยนไปทางไหนได้บ้าง (เครื่องสถานะของคำสั่งซื้อ)
//   waiting → ready → picked_up
//   waiting → cancelled
const NEXT_STATUSES = {
  waiting: ['ready', 'cancelled'],
  ready: ['picked_up'],
  picked_up: [],
  cancelled: [],
};

const isStaff = (user) => user.role === 'staff';

// ตัด userId ออกก่อนส่งให้ผู้ใช้ (ส่งเท่าที่จำเป็น)
function toPublicOrder(order) {
  const { userId: _hidden, ...rest } = order;
  return rest;
}

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

// คำขอที่ส่ง key เดิมซ้ำ ต้องเป็น "คำสั่งซื้อเดิม" จริง ๆ ไม่ใช่เอา key เก่ามาใช้กับของใหม่
function sameOrderRequest(existing, request) {
  return (
    existing.drinkId === request.drinkId &&
    existing.customer === request.customer &&
    existing.sweetness === request.sweetness &&
    existing.note === request.note
  );
}

/**
 * สร้างคำสั่งซื้อ คืน { order, replayed }
 * replayed = true แปลว่า key นี้เคยใช้แล้ว จึงคืนคำสั่งซื้อเดิม ไม่ได้สร้างใหม่
 */
export async function createOrder(db, user, input, { queueLimit, idempotencyKey = null }) {
  if (idempotencyKey !== null && !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
    throw new HttpError(400, 'ส่วนหัว Idempotency-Key ต้องเป็น A–Z, a–z, 0–9, _ หรือ - ยาว 8–100 ตัว');
  }

  const errors = validateOrder(input);
  if (hasErrors(errors)) throw validationFailed(errors);

  const drink = await findDrinkById(db, input.drinkId);
  if (!drink) throw validationFailed({ drinkId: 'ไม่พบเครื่องดื่มนี้' });

  const request = {
    drinkId: drink.id,
    userId: user.id, // มาจากเซสชันเท่านั้น ไม่เชื่อค่า userId ที่ผู้ใช้ส่งมา
    customer: input.customer.trim(),
    sweetness: input.sweetness,
    note: (input.note ?? '').trim(),
    price: drink.price, // ราคาจากฐานข้อมูล ไม่ใช่จากผู้ใช้ (กันแก้ราคาเอง)
    idempotencyKey,
  };

  // ธุรกรรม (บท 9): "ตรวจ key ซ้ำ → นับคิว → ออกเลขคิว → บันทึก" ต้องเป็นหน่วยเดียวกัน
  // ถ้าไม่ล็อก ลูกค้าสองคนกดพร้อมกันอาจได้เลขคิวเดียวกัน หรือทะลุขีดจำกัดคิว
  return db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock($1)', [QUEUE_LOCK_ID]);

    // ตรวจ key "หลังล็อก": ถ้าคำขอซ้ำสองอันมาถึงพร้อมกัน อันที่สองจะรอ แล้วเจอคำสั่งซื้อของอันแรก
    if (idempotencyKey) {
      const existing = await findOrderByIdempotencyKey(tx, user.id, idempotencyKey);
      if (existing) {
        if (!sameOrderRequest(existing, request)) {
          throw conflict('Idempotency-Key นี้ถูกใช้กับคำสั่งซื้ออื่นแล้ว');
        }
        return { order: toPublicOrder(existing), replayed: true };
      }
    }

    if ((await countWaitingOrders(tx)) >= queueLimit) {
      throw conflict('คิวเต็ม กรุณาลองใหม่ในอีกสักครู่');
    }

    const order = await insertOrder(tx, { ...request, queueNumber: await nextQueueNumber(tx) });
    return { order: toPublicOrder(order), replayed: false };
  });
}

export async function listMyOrders(db, user) {
  return (await listOrdersByUser(db, user.id)).map(toPublicOrder);
}

export async function listQueue(db) {
  return (await listActiveQueue(db)).map(toPublicOrder);
}

// ตรวจความเป็นเจ้าของ (กัน BOLA — OWASP API1:2023)
// ไม่ใช่เจ้าของและไม่ใช่พนักงาน → ตอบ 404 เหมือน "ไม่มีรายการนี้"
// (ถ้าตอบ 403 เท่ากับบอกคนร้ายว่า id นี้มีอยู่จริง)
async function loadOrderFor(db, user, id) {
  const order = await findOrderById(db, id);
  if (!order) throw notFound('ไม่พบคำสั่งซื้อ');
  if (order.userId !== user.id && !isStaff(user)) throw notFound('ไม่พบคำสั่งซื้อ');
  return order;
}

export async function getOrder(db, user, id) {
  return toPublicOrder(await loadOrderFor(db, user, id));
}

export async function changeOrderStatus(db, user, id, input) {
  const nextStatus = input?.status;
  if (!ORDER_STATUSES.includes(nextStatus)) {
    throw validationFailed({ status: `สถานะต้องเป็น ${ORDER_STATUSES.join(', ')}` });
  }

  const order = await loadOrderFor(db, user, id);

  // ลูกค้า (เจ้าของ) ทำได้อย่างเดียวคือยกเลิก งานอื่นเป็นของพนักงาน
  if (!isStaff(user) && nextStatus !== 'cancelled') {
    throw forbidden('เฉพาะพนักงานเท่านั้นที่เปลี่ยนสถานะนี้ได้');
  }
  if (!NEXT_STATUSES[order.status].includes(nextStatus)) {
    throw conflict(`เปลี่ยนจาก ${order.status} เป็น ${nextStatus} ไม่ได้`);
  }

  const updated = await updateOrderStatus(db, id, order.status, nextStatus);
  if (!updated) throw conflict('มีคนเปลี่ยนสถานะรายการนี้ไปก่อนแล้ว กรุณาโหลดใหม่');
  return toPublicOrder(updated);
}
