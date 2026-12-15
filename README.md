# Campus Coffee Queue

ระบบสั่งกาแฟและจัดคิวรับแก้วของร้านกาแฟในมหาวิทยาลัย (โปรเจกต์วิชา DTI 201)

- **ลูกค้า:** สมัครสมาชิก → ค้นหาเครื่องดื่ม → เลือกความหวาน ใส่หมายเหตุ → ได้หมายเลขคิว → ดูสถานะจน "พร้อมรับ"
- **พนักงาน:** ดูคิวทั้งหมด → กด "พร้อมรับ" → กด "ลูกค้ารับแล้ว"

สแตก: React (Vite) · Express 5 · PostgreSQL (PGlite ตอนพัฒนา) · GitHub Actions

## เริ่มใช้งาน (ไม่ต้องติดตั้ง PostgreSQL)

ต้องมี Node.js 22 ขึ้นไป

```powershell
Copy-Item .env.example .env   # แล้วเปิด .env ใส่ SEED_STAFF_PASSWORD (อย่างน้อย 8 ตัวอักษร)
npm run setup                 # ติดตั้งแพ็กเกจ (ครั้งแรกครั้งเดียว)
npm run dev                   # API :3000 + หน้าเว็บ :5173
```

เปิด http://localhost:5173 แล้วสมัครสมาชิกเพื่อสั่ง หรือล็อกอินด้วยบัญชีพนักงานตามที่ตั้งไว้ใน `.env`

ตอนพัฒนา backend ใช้ **PGlite** (PostgreSQL ที่เก็บเป็นไฟล์ใน `backend/.pgdata/`) จึงไม่ต้องติดตั้งฐานข้อมูล

## คำสั่ง (รันที่โฟลเดอร์บนสุด)

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run setup` | ติดตั้งแพ็กเกจทั้งหมด |
| `npm run dev` | รันระบบสำหรับพัฒนา |
| `npm test` | เทสต์ทั้งหมด (60 กรณี) |
| `npm run build` | build หน้าเว็บ |
| `npm run check` | test + ตรวจชุดข้อมูลการเรียนรู้ + build (ควรผ่านก่อน commit) |
| `npm run bench` | วัดความเร็ว `GET /api/drinks` เทียบงบประมาณ |
| `npm run learning:check` | ตรวจชุดข้อมูลการเรียนรู้ |
| `npm start` | รันแบบใช้งานจริง (เซิร์ฟเวอร์เดียว) |

## รันแบบใช้งานจริง

```powershell
npm run check   # เทสต์ + build หน้าเว็บ
npm start       # Express เสิร์ฟทั้งหน้าเว็บและ API
```

เปิด http://localhost:3000 · ตรวจสุขภาพที่ `/api/health` และ `/api/ready`
โปรเจกต์นี้ไม่ใช้ Docker (เหตุผลอยู่ในเอกสารระบบ หัวข้อบันทึกการตัดสินใจ)

## ใช้ PostgreSQL ตัวเต็ม (ไม่บังคับ)

```powershell
winget install --id PostgreSQL.PostgreSQL.17 -e
$psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
& $psql -U postgres -c "CREATE ROLE coffee LOGIN PASSWORD 'ตั้งรหัสเอง';"
& $psql -U postgres -c "CREATE DATABASE coffee OWNER coffee;"
```

แล้วตั้งใน `.env`: `DATABASE_URL=postgres://coffee:ตั้งรหัสเอง@localhost:5432/coffee`
เปิดเซิร์ฟเวอร์ใหม่ migration จะสร้างตารางให้เอง (log แสดง `"database":"postgres"`) ไม่ต้องแก้โค้ด

## โครงสร้าง

```
frontend/   หน้าเว็บ React
backend/    API Express: routes → services → repositories → PostgreSQL
  src/db/migrations/   โครงสร้างตาราง (migration)
  test/                เทสต์ integration + unit
  scripts/             สคริปต์วัดความเร็ว (bench)
docs/       เอกสารระบบ, รายงาน, โครงเรื่องสาธิต
  learning/            ชุดข้อมูลการเรียนรู้ (JSONL)
scripts/    ตัวตรวจชุดข้อมูลการเรียนรู้
```

## เอกสาร

- [docs/เอกสารระบบ.md](docs/เอกสารระบบ.md): ข้อตกลง API, พจนานุกรมข้อมูล, บันทึกการตัดสินใจ, ความปลอดภัย, การทดสอบ, deploy/rollback, ข้อจำกัดที่ทราบ, หลักฐาน
- [docs/รายงาน.md](docs/รายงาน.md): รายงานสรุปหนึ่งหน้า (ข้อสรุป, การกระทำถัดไป, ผลลัพธ์, หลักฐาน, ความเสี่ยง)
- [docs/โครงเรื่องสาธิต.md](docs/โครงเรื่องสาธิต.md): ลำดับการสาธิตและแผนสำรอง
- [docs/learning/](docs/learning/README.md): ชุดข้อมูลเส้นทางการเรียนรู้ (JSONL) พร้อมพจนานุกรมข้อมูล
