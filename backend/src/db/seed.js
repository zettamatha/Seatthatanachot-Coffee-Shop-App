// ข้อมูลตั้งต้น (seed): เมนูเครื่องดื่ม และบัญชีพนักงาน (ถ้าตั้งค่าไว้ใน .env)
// รันซ้ำได้ปลอดภัย เพราะใช้ ON CONFLICT DO NOTHING (มีอยู่แล้วก็ข้าม)

import { hashPassword } from '../services/authService.js';

const DRINKS = [
  ['AMERICANO', 'อเมริกาโน่', 'เอสเปรสโซ่ผสมน้ำ รสเข้ม ไม่มีนม', 45],
  ['LATTE', 'ลาเต้', 'เอสเปรสโซ่กับนมสด ฟองนมบาง ๆ', 55],
  ['CAPPUCCINO', 'คาปูชิโน่', 'เอสเปรสโซ่ นม และฟองนมหนานุ่ม', 55],
  ['MOCHA', 'มอคค่า', 'กาแฟผสมช็อกโกแลตและนม', 60],
  ['THAI-TEA', 'ชาไทย', 'ชาไทยสูตรเข้มข้น ใส่นม', 45],
  ['MATCHA-LATTE', 'มัทฉะลาเต้', 'ชาเขียวมัทฉะกับนมสด', 60],
  ['COCOA', 'โกโก้', 'โกโก้เข้มข้น หอมมัน', 50],
  ['HONEY-LEMON-SODA', 'น้ำผึ้งมะนาวโซดา', 'สดชื่น ไม่มีคาเฟอีน', 45],
];

export async function seed(db, config, logger) {
  for (const [sku, name, description, price] of DRINKS) {
    await db.query(
      `INSERT INTO drinks (sku, name, description, price)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (sku) DO NOTHING`,
      [sku, name, description, price],
    );
  }

  if (config.staffEmail && config.staffPassword) {
    const email = config.staffEmail.trim().toLowerCase();
    const { rows } = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
    if (rows.length === 0) {
      await db.query(
        `INSERT INTO users (email, password_hash, display_name, role)
         VALUES ($1, $2, 'พนักงานร้าน', 'staff')`,
        [email, await hashPassword(config.staffPassword)],
      );
      logger?.info('staff_account_created', { email });
    }
  }
}
