-- กันสั่งซ้ำเมื่อเน็ตหลุดแล้วกดใหม่ (บท 14: idempotency)
-- หน้าเว็บส่งส่วนหัว Idempotency-Key มากับ POST /api/orders
-- ถ้าผู้ใช้คนเดิมส่ง key เดิมซ้ำ เซิร์ฟเวอร์คืนคำสั่งซื้อเดิม ไม่สร้างใหม่
--
-- เข้ากันได้ย้อนหลัง: คอลัมน์เป็น NULL ได้ แอปเวอร์ชันเก่าที่ไม่รู้จักคอลัมน์นี้ยังทำงานได้

ALTER TABLE orders
  ADD COLUMN idempotency_key text
  CHECK (idempotency_key IS NULL OR idempotency_key ~ '^[A-Za-z0-9_-]{8,100}$');

-- key ไม่ซ้ำ "ภายในผู้ใช้คนเดียวกัน" (ผู้ใช้สองคนบังเอิญใช้ key เดียวกันได้)
-- partial index: ไม่นับแถวที่ไม่มี key
CREATE UNIQUE INDEX orders_user_idempotency_key_idx
  ON orders (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
