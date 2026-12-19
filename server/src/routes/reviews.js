import crypto from 'crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../db/pool.js';
import { JWT_SECRET, authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

const STAFF_ROLES = ['admin', 'marketing'];
const BOT_REVIEW_SOURCE = 'Telegram';

/**
 * Optional auth for public endpoints: staff see every review, everyone else only approved ones.
 * An invalid or missing token is treated as a guest (never a 401), so the public page keeps working.
 */
function isStaff(req) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return false;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    return STAFF_ROLES.includes(decoded?.role);
  } catch {
    return false;
  }
}

/** @mado_uzbot authenticates with a shared key (BOT_API_KEY). Constant-time compare. */
function isValidBotKey(header) {
  const expected = process.env.BOT_API_KEY?.trim();
  if (!expected || typeof header !== 'string') return false;
  const given = Buffer.from(header);
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && crypto.timingSafeEqual(given, wanted);
}

function cleanString(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// Get reviews. Guests (the public /reviews page) only ever receive approved reviews.
router.get('/', async (req, res) => {
  const { location_id } = req.query;
  const status = isStaff(req) ? req.query.status : 'approved';

  let query = 'SELECT id, author_name, rating, text, source, location_id, status, created_at FROM reviews';
  const params = [];
  const conditions = [];

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (location_id) {
    params.push(location_id);
    conditions.push(`location_id = $${params.length}`);
  }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');

  query += ' ORDER BY created_at DESC';

  const result = await pool.query(query, params);
  res.json(result.rows);
});

// Get review stats
router.get('/stats/summary', async (req, res) => {
  const result = await pool.query(`
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved,
      COUNT(CASE WHEN status = 'new' THEN 1 END) as new,
      ROUND(AVG(CASE WHEN status = 'approved' THEN rating ELSE NULL END)::numeric, 1) as avg_rating
    FROM reviews
  `);

  const ratingDist = await pool.query(`
    SELECT rating, COUNT(*) as count
    FROM reviews
    WHERE status = 'approved'
    GROUP BY rating
    ORDER BY rating DESC
  `);

  res.json({
    stats: result.rows[0],
    ratingDistribution: ratingDist.rows
  });
});

// Create review
router.post('/', async (req, res) => {
  const { author_name, rating, text, source, location_id } = req.body;

  if (!author_name || !rating || !text || !source) {
    return res.status(400).json({ error: 'Required fields missing' });
  }

  const result = await pool.query(`
    INSERT INTO reviews (author_name, rating, text, source, location_id, status)
    VALUES ($1, $2, $3, $4, $5, 'new')
    RETURNING id, author_name, rating
  `, [author_name, rating, text, source, location_id || null]);

  res.status(201).json(result.rows[0]);
});

// Review left inside @mado_uzbot. The bot already notified the group, so nothing is sent here.
router.post('/bot', async (req, res) => {
  if (!isValidBotKey(req.headers['x-bot-key'])) {
    return res.status(401).json({ error: 'Invalid bot key' });
  }

  const body = req.body ?? {};
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'rating must be an integer from 1 to 5' });
  }

  const result = await pool.query(
    `INSERT INTO reviews (author_name, rating, text, source, status)
     VALUES ($1, $2, $3, $4, 'new')
     RETURNING id`,
    [
      cleanString(body.author_name, 255) || 'Гость Telegram',
      rating,
      cleanString(body.text, 2000) || 'Без комментария',
      BOT_REVIEW_SOURCE,
    ]
  );

  res.status(201).json({ id: result.rows[0].id });
});

// Update review status
router.patch('/:id/status', authenticate, authorize(STAFF_ROLES), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({ error: 'Status required' });
  }

  const result = await pool.query(
    'UPDATE reviews SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status',
    [status, id]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Review not found' });
  }

  // Log activity
  await pool.query(
    'INSERT INTO activity_log (user_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)',
    [req.user.id, 'update', 'review', id, `Changed review status to ${status}`]
  );

  res.json(result.rows[0]);
});

// Delete review
router.delete('/:id', authenticate, authorize(['admin']), async (req, res) => {
  const { id } = req.params;

  const result = await pool.query('DELETE FROM reviews WHERE id = $1 RETURNING id, author_name', [id]);

  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Review not found' });
  }

  // Log activity
  await pool.query(
    'INSERT INTO activity_log (user_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)',
    [req.user.id, 'delete', 'review', id, `Deleted review by ${result.rows[0].author_name}`]
  );

  res.json({ message: 'Review deleted' });
});

export default router;
