import express from 'express';
import rateLimit from 'express-rate-limit';
import pool from '../db/pool.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  FEEDBACK_STATUSES,
  badRequest,
  cleanString,
  decryptSecret,
  encryptSecret,
  formatNegativeFeedback,
  isValidBotToken,
  isValidChatId,
  normalizeConfig,
  sanitizeContent,
  sanitizePlatforms,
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

const CHAT_ID_ERROR =
  'Некорректный Chat ID. Пример для группы: -1001234567890, для канала: @channel_name';
const TOKEN_ERROR = 'Некорректный формат токена. Пример: 123456789:AAH...';

async function loadConfig() {
  const { rows } = await pool.query('SELECT * FROM qr_landing_config WHERE id = 1');
  return normalizeConfig(rows[0]);
}

async function logActivity(userId, action, details, targetId = null) {
  await pool.query(
    'INSERT INTO activity_log (user_id, action, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)',
    [userId, action, 'qr_landing', targetId, details]
  );
}

async function notifyManagers(config, text) {
  const token = decryptSecret(config.telegram_bot_token_enc);
  if (!token || !config.telegram_chat_id) {
    return { status: 'skipped', error: 'Telegram не настроен' };
  }
  try {
    await sendTelegramMessage(token, config.telegram_chat_id, text);
    return { status: 'sent', error: null };
  } catch (error) {
    console.error('QR feedback Telegram error:', error.message);
    return { status: 'failed', error: String(error.message).slice(0, 500) };
  }
}

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id < 1) throw badRequest('Некорректный ID');
  return id;
}

// ── Public ────────────────────────────────────────────────────────────────────

// Page data for the guest landing. No token / chat id ever leaves the server here.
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

  const { rows } = await pool.query(
    `INSERT INTO qr_feedback (platform, platform_name, rating, comment, contact, table_ref)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [platform.id, platform.name, rating, comment, contact || null, table || null]
  );
  const feedbackId = rows[0].id;

  const delivery = await notifyManagers(
    config,
    formatNegativeFeedback({ rating, platform: platform.name, table, comment, contact })
  );
  await pool.query(
    'UPDATE qr_feedback SET telegram_status = $1, telegram_error = $2 WHERE id = $3',
    [delivery.status, delivery.error, feedbackId]
  );

  res.status(201).json({ action: 'internal', id: feedbackId });
});

// ── Admin: settings ───────────────────────────────────────────────────────────

router.get('/admin', ...adminOnly, async (req, res) => {
  res.json(toAdminView(await loadConfig()));
});

router.put('/admin', ...adminOnly, async (req, res) => {
  const body = req.body ?? {};
  const current = await loadConfig();

  const content = body.content !== undefined ? sanitizeContent(body.content, current.content) : current.content;
  const platforms = body.platforms !== undefined ? sanitizePlatforms(body.platforms) : current.platforms;
  const gatingEnabled = body.gating_enabled !== undefined ? body.gating_enabled === true : current.gating_enabled;

  let threshold = current.rating_threshold;
  if (body.rating_threshold !== undefined) {
    threshold = Number(body.rating_threshold);
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 4) {
      throw badRequest('Порог оценки должен быть от 1 до 4');
    }
  }

  let chatId = current.telegram_chat_id;
  if (body.telegram_chat_id !== undefined) {
    chatId = cleanString(body.telegram_chat_id, 100);
    if (chatId && !isValidChatId(chatId)) throw badRequest(CHAT_ID_ERROR);
  }

  // The token is write-only: it is replaced only when a new value is sent, or cleared explicitly.
  let tokenEnc = current.telegram_bot_token_enc;
  if (body.clear_telegram_bot_token === true) tokenEnc = null;
  const newToken = cleanString(body.telegram_bot_token, 200);
  if (newToken) {
    if (!isValidBotToken(newToken)) throw badRequest(TOKEN_ERROR);
    tokenEnc = encryptSecret(newToken);
  }

  await pool.query(
    `INSERT INTO qr_landing_config
       (id, content, platforms, gating_enabled, rating_threshold, telegram_bot_token_enc, telegram_chat_id, updated_by, updated_at)
     VALUES (1, $1, $2, $3, $4, $5, $6, $7, NOW())
     ON CONFLICT (id) DO UPDATE SET
       content = EXCLUDED.content,
       platforms = EXCLUDED.platforms,
       gating_enabled = EXCLUDED.gating_enabled,
       rating_threshold = EXCLUDED.rating_threshold,
       telegram_bot_token_enc = EXCLUDED.telegram_bot_token_enc,
       telegram_chat_id = EXCLUDED.telegram_chat_id,
       updated_by = EXCLUDED.updated_by,
       updated_at = NOW()`,
    [JSON.stringify(content), JSON.stringify(platforms), gatingEnabled, threshold, tokenEnc, chatId || null, req.user.id]
  );

  await logActivity(req.user.id, 'update', 'Обновлены настройки QR-лендинга');
  res.json(toAdminView(await loadConfig()));
});

// Test message. Uses unsaved values from the form when given, otherwise the saved ones.
router.post('/admin/telegram/test', ...adminOnly, telegramTestLimiter, async (req, res) => {
  const body = req.body ?? {};
  const current = await loadConfig();

  const draftToken = cleanString(body.telegram_bot_token, 200);
  if (draftToken && !isValidBotToken(draftToken)) throw badRequest(TOKEN_ERROR);
  const token = draftToken || decryptSecret(current.telegram_bot_token_enc);
  const chatId = cleanString(body.telegram_chat_id, 100) || current.telegram_chat_id;

  if (!token) throw badRequest('Укажите Telegram Bot Token');
  if (!chatId) throw badRequest('Укажите Chat ID группы');
  if (!isValidChatId(chatId)) throw badRequest(CHAT_ID_ERROR);

  try {
    await sendTelegramMessage(
      token,
      chatId,
      '✅ Тестовое сообщение QR-лендинга\nБот подключён: сюда будут приходить негативные отзывы гостей.'
    );
  } catch (error) {
    return res.status(502).json({ error: `Telegram отклонил запрос: ${error.message}` });
  }

  await logActivity(req.user.id, 'test', 'Отправлено тестовое сообщение в Telegram (QR-лендинг)');
  res.json({ ok: true });
});

// ── Admin: internal reviews ───────────────────────────────────────────────────

router.get('/admin/feedback', ...adminOnly, async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
  const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
  const status = FEEDBACK_STATUSES.includes(req.query.status) ? req.query.status : null;

  const where = status ? 'WHERE status = $1' : '';
  const params = status ? [status] : [];

  const [list, count] = await Promise.all([
    pool.query(
      `SELECT id, platform, platform_name, rating, comment, contact, table_ref,
              telegram_status, telegram_error, status, created_at
       FROM qr_feedback ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    pool.query(`SELECT COUNT(*)::int AS total FROM qr_feedback ${where}`, params),
  ]);

  res.json({ data: list.rows, total: count.rows[0].total, limit, offset });
});

router.patch('/admin/feedback/:id/status', ...adminOnly, async (req, res) => {
  const id = parseId(req.params.id);
  const { status } = req.body ?? {};
  if (!FEEDBACK_STATUSES.includes(status)) throw badRequest('Некорректный статус');

  const result = await pool.query(
    'UPDATE qr_feedback SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status',
    [status, id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Отзыв не найден' });

  await logActivity(req.user.id, 'update', `Статус внутреннего отзыва #${id}: ${status}`, id);
  res.json(result.rows[0]);
});

router.delete('/admin/feedback/:id', ...adminOnly, async (req, res) => {
  const id = parseId(req.params.id);
  const result = await pool.query('DELETE FROM qr_feedback WHERE id = $1 RETURNING id', [id]);
  if (result.rows.length === 0) return res.status(404).json({ error: 'Отзыв не найден' });

  await logActivity(req.user.id, 'delete', `Удалён внутренний отзыв #${id}`, id);
  res.json({ message: 'Отзыв удалён' });
});

export default router;
