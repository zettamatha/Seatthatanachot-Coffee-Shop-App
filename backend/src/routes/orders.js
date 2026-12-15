import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  changeOrderStatus,
  createOrder,
  getOrder,
  listMyOrders,
  listQueue,
} from '../services/orderService.js';
import { parseId } from './params.js';

// ทุกเส้นทางในไฟล์นี้ต้องล็อกอิน และข้อมูลเป็นของส่วนตัว ห้ามแคชร่วม
export function ordersRouter({ db, config }) {
  const router = Router();

  router.use(requireAuth);
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });

  // POST /api/orders  สร้างคำสั่งซื้อของ "ผู้ใช้ที่ล็อกอินอยู่"
  // ส่วนหัว Idempotency-Key (ไม่บังคับ): ส่ง key เดิมซ้ำ = ได้คำสั่งซื้อเดิม 200 ไม่สร้างใหม่
  router.post('/', async (req, res) => {
    const { order, replayed } = await createOrder(db, req.user, req.body ?? {}, {
      queueLimit: config.queueLimit,
      idempotencyKey: req.get('Idempotency-Key') ?? null,
    });
    if (replayed) res.set('Idempotent-Replayed', 'true');
    res.status(replayed ? 200 : 201).location(`/api/orders/${order.id}`).json(order);
  });

  // GET /api/orders  คำสั่งซื้อของฉันเท่านั้น
  router.get('/', async (req, res) => {
    res.json(await listMyOrders(db, req.user));
  });

  // GET /api/orders/queue  คิวที่ยังไม่เสร็จทั้งหมด (พนักงานเท่านั้น)
  // ต้องประกาศก่อน /:id ไม่งั้น "queue" จะถูกตีความเป็น id
  router.get('/queue', requireRole('staff'), async (req, res) => {
    res.json(await listQueue(db));
  });

  // GET /api/orders/5
  router.get('/:id', async (req, res) => {
    res.json(await getOrder(db, req.user, parseId(req.params.id)));
  });

  // PATCH /api/orders/5  { "status": "ready" }
  router.patch('/:id', async (req, res) => {
    res.json(await changeOrderStatus(db, req.user, parseId(req.params.id), req.body));
  });

  return router;
}
