import { Router } from 'express';
import { notFound } from '../errors.js';
import { findDrinkById, listDrinks } from '../repositories/drinkRepository.js';
import { parseId, parseListQuery } from './params.js';

// เมนูเป็นข้อมูลสาธารณะ ไม่ต้องล็อกอิน และแคชได้สั้น ๆ (บท 14)
export function drinksRouter({ db }) {
  const router = Router();

  // GET /api/drinks?q=ลาเต้&limit=50&offset=0
  router.get('/', async (req, res) => {
    const query = parseListQuery(req.query);
    const drinks = await listDrinks(db, query);
    res.set('Cache-Control', 'public, max-age=30');
    res.json(drinks);
  });

  // GET /api/drinks/2
  router.get('/:id', async (req, res) => {
    const drink = await findDrinkById(db, parseId(req.params.id));
    if (!drink) throw notFound('ไม่พบเครื่องดื่มนี้');
    res.set('Cache-Control', 'public, max-age=30');
    res.json(drink);
  });

  return router;
}
