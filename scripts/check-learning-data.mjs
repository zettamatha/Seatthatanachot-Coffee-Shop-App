// ตรวจชุดข้อมูลเส้นทางการเรียนรู้ (บท 13)
//
// รัน: npm run learning:check
//
// ตรวจ 3 อย่าง:
//   1. สคีมา: ทุกบรรทัดเป็น JSON ที่มีช่องครบ ชนิดถูก ไม่มีช่องแปลกปลอม (พจนานุกรมข้อมูลอยู่ใน docs/learning/README.md)
//   2. ความเป็นส่วนตัวและที่มา: ไม่มีอีเมล/เบอร์โทร/คำว่า password=, ไฟล์ที่อ้างเป็นหลักฐานต้องมีอยู่จริง
//   3. การค้นคืน: ใช้ชุดคำถาม questions.jsonl ค้นด้วยวิธีง่าย ๆ แล้ววัดว่าเจอรายการที่ถูกใน 3 อันดับแรกกี่ข้อ
//      (วัด "การค้นคืน" แยกจาก "คำตอบของโมเดล" ตามบท 13)

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_FILE = join(ROOT, 'docs/learning/decisions.jsonl');
const QUESTIONS_FILE = join(ROOT, 'docs/learning/questions.jsonl');

const TEXT_FIELDS = ['topic', 'observation', 'interpretation', 'decision', 'verification'];
const FIELDS = [
  'id', 'recorded_on', 'chapter', ...TEXT_FIELDS, 'tags', 'evidence', 'source_type', 'confidence', 'provenance',
];
const SOURCE_TYPES = ['test', 'log', 'measurement', 'manual_test', 'review', 'decision', 'book'];
const CONFIDENCE = ['high', 'medium', 'low'];
const DRAFTED_BY = ['student', 'ai_assistant', 'student_with_ai'];
const RECALL_TARGET = 0.8;

// ข้อมูลส่วนบุคคล/ข้อมูลลับที่ห้ามอยู่ในชุดข้อมูล
const PRIVACY_PATTERNS = [
  ['อีเมล', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  ['เบอร์โทร', /\b0\d{8,9}\b/],
  ['รหัสผ่าน', /password\s*[=:]/i],
];

function readJsonl(file) {
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line, index) => ({ line, lineNo: index + 1 }))
    .filter(({ line }) => line.trim() !== '');
}

function validateRecord(record) {
  const errors = [];
  const isText = (v, max = 400) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

  for (const field of FIELDS) if (!(field in record)) errors.push(`ไม่มีช่อง ${field}`);
  for (const field of Object.keys(record)) if (!FIELDS.includes(field)) errors.push(`มีช่องแปลกปลอม ${field}`);

  if (!/^LT-\d{3}$/.test(record.id ?? '')) errors.push('id ต้องเป็นรูปแบบ LT-000');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.recorded_on ?? '')) errors.push('recorded_on ต้องเป็น YYYY-MM-DD');
  if (!Number.isInteger(record.chapter) || record.chapter < 1 || record.chapter > 16) errors.push('chapter ต้องเป็นบท 1–16');
  for (const field of TEXT_FIELDS) if (!isText(record[field])) errors.push(`${field} ต้องเป็นข้อความ 1–400 ตัวอักษร`);
  if (!Array.isArray(record.tags) || record.tags.length === 0 || !record.tags.every((t) => isText(t, 40))) {
    errors.push('tags ต้องเป็นรายการข้อความอย่างน้อย 1 คำ');
  }
  if (!Array.isArray(record.evidence) || record.evidence.length === 0) {
    errors.push('evidence ต้องมีหลักฐานอย่างน้อย 1 รายการ');
  } else {
    for (const item of record.evidence) {
      // หลักฐานเป็นได้ 2 แบบ: ไฟล์ใน repo ที่ต้องมีอยู่จริง หรือข้อสังเกตด้วยมือที่ขึ้นต้นด้วย "manual:"
      if (typeof item !== 'string') errors.push('evidence ต้องเป็นข้อความ');
      else if (!item.startsWith('manual:') && !existsSync(join(ROOT, item))) errors.push(`ไม่พบไฟล์หลักฐาน ${item}`);
    }
  }
  if (!SOURCE_TYPES.includes(record.source_type)) errors.push(`source_type ต้องเป็นหนึ่งใน ${SOURCE_TYPES.join(', ')}`);
  if (!CONFIDENCE.includes(record.confidence)) errors.push(`confidence ต้องเป็นหนึ่งใน ${CONFIDENCE.join(', ')}`);
  const p = record.provenance;
  if (typeof p !== 'object' || p === null || !DRAFTED_BY.includes(p.drafted_by) || typeof p.reviewed_by_student !== 'boolean') {
    errors.push('provenance ต้องมี drafted_by และ reviewed_by_student (true/false)');
  }

  const text = JSON.stringify(record);
  for (const [name, pattern] of PRIVACY_PATTERNS) if (pattern.test(text)) errors.push(`พบข้อมูลที่ห้ามเก็บ: ${name}`);
  return errors;
}

// ค้นคืนแบบง่าย: ภาษาไทยไม่เว้นวรรคระหว่างคำ จึงเทียบ "ตัวอักษรติดกัน 2 ตัว" (bigram) แทนการตัดคำ
function bigrams(text) {
  const clean = text.toLowerCase().replace(/\s+/g, ' ');
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i += 1) set.add(clean.slice(i, i + 2));
  return set;
}

function similarity(a, b) {
  let shared = 0;
  for (const gram of a) if (b.has(gram)) shared += 1;
  return shared / (a.size + b.size - shared); // Jaccard
}

function retrieve(question, records, k = 3) {
  const q = bigrams(question);
  return records
    .map((r) => ({
      id: r.id,
      score: similarity(q, bigrams([r.topic, r.tags.join(' '), r.observation, r.interpretation, r.decision].join(' '))),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r) => r.id);
}

let failed = false;
const records = [];
const seenIds = new Set();

for (const { line, lineNo } of readJsonl(DATA_FILE)) {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    console.log(`บรรทัด ${lineNo}: ไม่ใช่ JSON ที่ถูกต้อง`);
    failed = true;
    continue;
  }
  const errors = validateRecord(record);
  if (seenIds.has(record.id)) errors.push(`id ซ้ำ ${record.id}`);
  seenIds.add(record.id);
  for (const error of errors) console.log(`บรรทัด ${lineNo} (${record.id}): ${error}`);
  if (errors.length > 0) failed = true;
  else records.push(record);
}

const reviewed = records.filter((r) => r.provenance.reviewed_by_student).length;
console.log(`สคีมาและความเป็นส่วนตัว: ผ่าน ${records.length} รายการ`);
console.log(`ที่มา: นักศึกษาตรวจแล้ว ${reviewed}/${records.length} รายการ`);

const questions = readJsonl(QUESTIONS_FILE).map(({ line }) => JSON.parse(line));
let hits = 0;
for (const { question, expected } of questions) {
  for (const id of expected) if (!seenIds.has(id)) { console.log(`คำถามอ้างถึง id ที่ไม่มี: ${id}`); failed = true; }
  const top = retrieve(question, records);
  const hit = expected.some((id) => top.includes(id));
  if (hit) hits += 1;
  else console.log(`ค้นไม่เจอใน 3 อันดับแรก: "${question}" ได้ ${top.join(', ')} แต่คาดหวัง ${expected.join(', ')}`);
}
const recall = questions.length ? hits / questions.length : 0;
console.log(`การค้นคืน: เจอคำตอบที่ถูกใน 3 อันดับแรก ${hits}/${questions.length} ข้อ (recall@3 = ${recall.toFixed(2)}, เป้า ≥ ${RECALL_TARGET})`);
if (recall < RECALL_TARGET) failed = true;

console.log(failed ? 'ผลรวม: ไม่ผ่าน' : 'ผลรวม: ผ่าน');
process.exitCode = failed ? 1 : 0;
