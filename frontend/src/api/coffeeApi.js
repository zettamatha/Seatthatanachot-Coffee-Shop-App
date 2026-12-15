// ชั้นบริการ API (บท 4 และ 6)
// คอมโพเนนต์ไม่เรียก fetch เอง แต่เรียกฟังก์ชันในไฟล์นี้แทน
// ข้อดี: ถ้า URL หรือรูปแบบข้อมูลของ API เปลี่ยน แก้ที่ไฟล์นี้ไฟล์เดียว

const BASE_URL = '/api';

/** ข้อผิดพลาดที่เซิร์ฟเวอร์ตอบกลับมา (มีรหัสสถานะ HTTP) */
export class ApiError extends Error {
  constructor(status, problem) {
    super(problem?.title ?? `เซิร์ฟเวอร์ตอบกลับด้วยรหัส ${status}`);
    this.name = 'ApiError';
    this.status = status;
    // ข้อผิดพลาดรายช่อง เช่น { customer: 'กรุณากรอกชื่อผู้รับ' } (มีเมื่อได้ 422)
    this.fieldErrors = problem?.errors ?? {};
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(BASE_URL + path, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
    });
  } catch (error) {
    // ถ้าเรายกเลิกคำขอเอง (AbortController) ให้ส่งต่อไปตามเดิม
    if (error.name === 'AbortError') throw error;
    // กรณีอื่นคือเครือข่ายล่ม/เซิร์ฟเวอร์ไม่ทำงาน — fetch จะ reject ด้วย TypeError
    throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่');
  }

  // 204 No Content = สำเร็จแต่ไม่มีเนื้อหา ห้ามเรียก response.json()
  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') ?? '';
  const body = contentType.includes('json') ? await response.json() : null;

  // จุดสำคัญ: fetch "สำเร็จ" แม้เซิร์ฟเวอร์ตอบ 404 หรือ 500
  // เราจึงต้องตรวจ response.ok (true เฉพาะรหัส 200–299) เอง
  if (!response.ok) {
    throw new ApiError(response.status, body);
  }
  return body;
}

/** GET /api/drinks?q=... → อาร์เรย์ของเครื่องดื่ม */
export function listDrinks(query, signal) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  const search = params.toString();
  return request(`/drinks${search ? `?${search}` : ''}`, { signal });
}

function sendJson(method, path, data, extraHeaders = {}) {
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

// ---------- คำสั่งซื้อ ----------

/**
 * POST /api/orders → คำสั่งซื้อที่สร้างแล้ว (มีหมายเลขคิว)
 * idempotencyKey: ส่ง key เดิมตอนลองใหม่ เซิร์ฟเวอร์จะคืนคำสั่งซื้อเดิม ไม่สร้างซ้ำ
 */
export function createOrder(order, idempotencyKey) {
  return sendJson('POST', '/orders', order, { 'Idempotency-Key': idempotencyKey });
}

/** GET /api/orders → คำสั่งซื้อของฉัน */
export function listMyOrders(signal) {
  return request('/orders', { signal });
}

/** GET /api/orders/queue → คิวทั้งหมดที่ยังไม่เสร็จ (พนักงาน) */
export function listQueue(signal) {
  return request('/orders/queue', { signal });
}

/** PATCH /api/orders/:id → เปลี่ยนสถานะ */
export function updateOrderStatus(id, status) {
  return sendJson('PATCH', `/orders/${id}`, { status });
}

// ---------- บัญชีผู้ใช้ ----------
// ไม่ต้องจัดการโทเคนเอง: เซิร์ฟเวอร์ตั้งคุกกี HttpOnly และเบราว์เซอร์แนบไปกับทุกคำขอให้อัตโนมัติ
// (ห้ามเก็บโทเคนใน localStorage เพราะถ้าโดน XSS สคริปต์ร้ายจะอ่านได้)

/** GET /api/auth/me → ผู้ใช้ปัจจุบัน หรือ null ถ้ายังไม่ล็อกอิน */
export async function getCurrentUser() {
  try {
    return await request('/auth/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function login(credentials) {
  return sendJson('POST', '/auth/login', credentials);
}

export function register(data) {
  return sendJson('POST', '/auth/register', data);
}

export function logout() {
  return sendJson('POST', '/auth/logout');
}
