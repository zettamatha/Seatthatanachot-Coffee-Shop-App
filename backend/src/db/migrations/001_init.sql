-- โครงสร้างตารางเริ่มต้นของ Campus Coffee Queue
-- ดูความหมายของทุกคอลัมน์ที่ docs/เอกสารระบบ.md หัวข้อ "พจนานุกรมข้อมูล"

CREATE TABLE drinks (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku          text    NOT NULL UNIQUE CHECK (sku ~ '^[A-Z0-9-]{2,40}$'),
  name         text    NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  description  text    NOT NULL DEFAULT '',
  price        integer NOT NULL CHECK (price BETWEEN 1 AND 1000), -- หน่วย: บาท
  is_available boolean NOT NULL DEFAULT true
);

CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,          -- แฮช Argon2id ห้ามเก็บรหัสผ่านจริง
  display_name  text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 40),
  role          text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'staff')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,          -- SHA-256 ของโทเคนในคุกกี ไม่ใช่โทเคนจริง
  user_id    integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  drink_id     integer NOT NULL REFERENCES drinks (id),
  user_id      integer NOT NULL REFERENCES users (id),
  queue_number integer NOT NULL CHECK (queue_number > 0),
  customer     text    NOT NULL CHECK (length(customer) BETWEEN 1 AND 40),
  sweetness    integer NOT NULL CHECK (sweetness IN (0, 25, 50, 75, 100)),
  note         text    NOT NULL DEFAULT '' CHECK (length(note) <= 100),
  status       text    NOT NULL DEFAULT 'waiting'
               CHECK (status IN ('waiting', 'ready', 'picked_up', 'cancelled')),
  price        integer NOT NULL CHECK (price > 0), -- ราคา ณ ตอนสั่ง (เมนูขึ้นราคาภายหลัง บิลเก่าไม่เปลี่ยน)
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ดัชนีออกแบบจากคิวรีที่ใช้จริง (บท 9):
-- "คำสั่งซื้อของฉัน เรียงใหม่สุดก่อน"  → WHERE user_id = ? ORDER BY created_at DESC
CREATE INDEX orders_user_created_idx ON orders (user_id, created_at DESC);
-- "คิวที่ยังไม่เสร็จ เรียงตามเวลา" (หน้าพนักงาน) → WHERE status IN (...) ORDER BY created_at
CREATE INDEX orders_status_created_idx ON orders (status, created_at);
-- ลบเซสชันทั้งหมดของผู้ใช้ / ON DELETE CASCADE
CREATE INDEX sessions_user_idx ON sessions (user_id);
