// service = กติกาธุรกิจ (บท 8): ไม่รู้จัก req/res รู้แค่ "สมัคร/ล็อกอิน ต้องทำอะไรบ้าง"

import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { HttpError, unauthorized, validationFailed } from '../errors.js';
import { hasErrors } from '../validation/orderRules.js';
import { validateLogin, validateRegistration } from '../validation/authRules.js';
import {
  createSession,
  createUser,
  deleteSession,
  findUserByEmail,
  findUserBySessionHash,
} from '../repositories/userRepository.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 วัน

// ---------- รหัสผ่าน: Argon2id (บท 10) ----------
// ห้ามเขียนแฮชเอง ห้ามใช้ MD5/SHA ตรง ๆ กับรหัสผ่าน
// argon2 สร้าง salt สุ่มให้ทุกครั้ง และเก็บ salt ไว้ในข้อความแฮชเอง

export function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id });
}

// แฮชหลอก ใช้ตอน "ไม่พบอีเมล" เพื่อให้ใช้เวลาตอบเท่ากับกรณีรหัสผิด
// คนร้ายจึงจับเวลาเดาไม่ได้ว่าอีเมลไหนมีในระบบ
let dummyHashPromise;
function getDummyHash() {
  dummyHashPromise ??= hashPassword('dummy-password-for-timing');
  return dummyHashPromise;
}

// ---------- เซสชัน ----------
// โทเคน = ตัวเลขสุ่ม 256 บิต อยู่ในคุกกีของผู้ใช้
// ฐานข้อมูลเก็บแค่ SHA-256 ของโทเคน: ถ้าฐานข้อมูลรั่ว คนร้ายก็เอาไปใช้ล็อกอินไม่ได้
// (ใช้ SHA-256 ได้เพราะโทเคนสุ่มยาวมาก เดาไม่ได้ ต่างจากรหัสผ่านที่คนตั้งเองซึ่งต้องใช้ Argon2)

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

async function startSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  await createSession(db, {
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export async function register(db, input) {
  const errors = validateRegistration(input);
  if (hasErrors(errors)) throw validationFailed(errors);

  // เลือกเฉพาะฟิลด์ที่อนุญาต ถ้าผู้ใช้แอบส่ง role: 'staff' มาด้วย ก็จะถูกทิ้งไป (กัน mass assignment)
  const user = await createUser(db, {
    email: input.email.trim().toLowerCase(),
    passwordHash: await hashPassword(input.password),
    displayName: input.displayName.trim(),
  });
  if (!user) throw new HttpError(409, 'อีเมลนี้ถูกใช้สมัครแล้ว');

  return { user, token: await startSession(db, user.id) };
}

export async function login(db, input) {
  const errors = validateLogin(input);
  if (hasErrors(errors)) throw validationFailed(errors);

  const found = await findUserByEmail(db, input.email.trim().toLowerCase());
  const hash = found?.passwordHash ?? (await getDummyHash());
  const passwordOk = await argon2.verify(hash, input.password);

  // ข้อความเดียวกันทั้ง "ไม่พบอีเมล" และ "รหัสผิด" ไม่บอกใบ้คนร้าย
  if (!found || !passwordOk) throw unauthorized('อีเมลหรือรหัสผ่านไม่ถูกต้อง');

  const { passwordHash: _hidden, ...user } = found; // ตัดแฮชออกก่อนส่งกลับ
  return { user, token: await startSession(db, user.id) };
}

export function findUserByToken(db, token) {
  return findUserBySessionHash(db, hashToken(token));
}

export function logout(db, token) {
  return deleteSession(db, hashToken(token));
}
