import express from 'express';
import rateLimit from 'express-rate-limit';
import pool from '../db/pool.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  QR_REVIEW_SOURCE,
  QR_SETTINGS_KEY,
  badRequest,
  cleanString,
  formatNegativeFeedback,
  getTelegramTarget,
  normalizeConfig,
  sanitizeContent,
  sanitizePlatforms,
  sanitizeThreshold,
  sanitizeTranslations,
  sendTelegramMessage,
  toAdminView,
  toPublicView,
} from '../lib/qrLanding.js';

const router = express.Router();
const adminOnly = [authenticate, authorize(['admin'])];

// Guests: max 10 reviews per IP per 15 minutes (protects the Telegram group from spam)
const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Слишком много отзывов. Попробуйте позже.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const telegramTestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: 'Слишком много тестовых сообщений. Подождите минуту.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const TELEGRAM_NOT_CONFIGURED =
  'Telegram не настроен на сервере: добавьте TELEGRAM_BOT_TOKEN и TELEGRAM_REVIEWS_CHAT_ID в server/.env и перезапустите сервер';

// Config is one JSON row in the existing settings table, so no migration is needed.
async function loadConfig() {
  const { rows } = await pool.query('SELECT value FROM settings WHERE key = $1', [QR_SETTINGS_KEY]);
  let stored;
  try {
    stored = rows[0] ? JSON.parse(rows[0].value) : undefined;
  } catch {
    console.error('QR landing: settings value is not valid JSON, using defaults');
  }
  return normalizeConfig(stored);
}

async function saveConfig(config) {
  await pool.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [QR_SETTINGS_KEY, JSON.stringify(config)]
  );
}

async function logActivity(userId, action, details) {
  await pool.query(
    'INSERT INTO activity_log (user_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)',
    [userId, action, 'qr_landing', null, details]
  );
}

/** Contact and table have no columns in `reviews`, so they go into the text for managers. */
function buildReviewText({ comment, platform, table, contact }) {
  const meta = [
    `Площадка: ${platform}`,
    table && `Стол: ${table}`,
    contact && `Контакт: ${contact}`,
  ].filter(Boolean);
  return `${comment}\n\n${meta.join('\n')}`;
}

/** Runs after the response is sent: retries can take ~20 s and the guest should not wait for them. */
function notifyTelegramInBackground(reviewId, text) {
  const target = getTelegramTarget();
  if (!target) {
    console.warn(`QR review #${reviewId}: Telegram is not configured, saved to reviews only`);
    return;
  }
  sendTelegramMessage(target, text).catch((error) => {
    // The review is already saved in /admin/reviews, so nothing is lost
    console.error(`QR review #${reviewId}: Telegram error after retries:`, error.message);
  });
}

// ── Public ────────────────────────────────────────────────────────────────────

router.get('/public', async (req, res) => {
  const config = await loadConfig();
  res.set('Cache-Control', 'no-store');
  res.json(toPublicView(config));
});

// Guest review. The server re-checks the gating rule, so a modified client cannot bypass it.
router.post('/feedback', feedbackLimiter, async (req, res) => {
  const body = req.body ?? {};
  const config = await loadConfig();

  const platform = config.platforms.find((p) => p.id === body.platform && p.enabled);
  if (!platform) throw badRequest('Неизвестная площадка');

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw badRequest('Оценка должна быть от 1 до 5');
  }

  const isNegative = config.gating_enabled && rating <= config.rating_threshold;
  if (!isNegative) {
    return res.json({ action: 'redirect', url: platform.url || null });
  }

  const comment = cleanString(body.comment, 2000);
  if (!comment) throw badRequest('Пожалуйста, расскажите, что пошло не так');
  const contact = cleanString(body.contact, 255);
  const table = cleanString(body.table, 50);

  // Lands in /admin/reviews with status "new"; it is never public until someone approves it.
  const { rows } = await pool.query(
    `INSERT INTO reviews (author_name, rating, text, source, status)
     VALUES ($1, $2, $3, $4, 'new')
     RETURNING id`,
    [
      table ? `Гость QR (стол ${table})` : 'Гость QR',
      rating,
      buildReviewText({ comment, platform: platform.name, table, contact }),
      QR_REVIEW_SOURCE,
    ]
  );
  const reviewId = rows[0].id;

  res.status(201).json({ action: 'internal', id: reviewId });

  notifyTelegramInBackground(
    reviewId,
    formatNegativeFeedback({ id: reviewId, rating, platform: platform.name, table, comment, contact })
  );
});

// ── Admin ─────────────────────────────────────────────────────────────────────

router.get('/admin', ...adminOnly, async (req, res) => {
  res.json(toAdminView(await loadConfig()));
});

router.put('/admin', ...adminOnly, async (req, res) => {
  const body = req.body ?? {};
  const current = await loadConfig();

  const next = {
    content: body.content !== undefined ? sanitizeContent(body.content, current.content) : current.content,
    translations:
      body.translations !== undefined ? sanitizeTranslations(body.translations) : current.translations,
    platforms: body.platforms !== undefined ? sanitizePlatforms(body.platforms) : current.platforms,
    gating_enabled: body.gating_enabled !== undefined ? body.gating_enabled === true : current.gating_enabled,
    rating_threshold:
      body.rating_threshold !== undefined ? sanitizeThreshold(body.rating_threshold) : current.rating_threshold,
  };

  await saveConfig(next);
  await logActivity(req.user.id, 'update', 'Обновлены настройки QR-лендинга');
  res.json(toAdminView(next));
});

router.post('/admin/telegram/test', ...adminOnly, telegramTestLimiter, async (req, res) => {
  const target = getTelegramTarget();
  if (!target) throw badRequest(TELEGRAM_NOT_CONFIGURED);

  try {
    await sendTelegramMessage(
      target,
      '✅ Тестовое сообщение QR-лендинга\nСюда будут приходить негативные отзывы гостей с QR-страницы.'
    );
  } catch (error) {
    return res.status(502).json({ error: `Telegram отклонил запрос: ${error.message}` });
  }

  await logActivity(req.user.id, 'test', 'Отправлено тестовое сообщение в Telegram (QR-лендинг)');
  res.json({ ok: true });
});

export default router;
