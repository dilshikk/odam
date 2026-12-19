import crypto from 'crypto';
import { JWT_SECRET } from '../middleware/auth.js';

// ── Defaults ──────────────────────────────────────────────────────────────────

export const DEFAULT_CONTENT = {
  hero_image_url:
    'https://images.unsplash.com/photo-1663530761401-15eefb544889?auto=format&fit=crop&w=1080&q=80',
  restaurant_name: 'RESTAURANT NAME',
  subtitle: 'Спасибо, что посетили нас!',
  reviews_title: 'Поделитесь впечатлениями',
  reviews_subtitle: 'Ваш отзыв помогает нам становиться лучше',
  menu_button_text: 'Посмотреть меню',
  menu_button_url: '/qr/menu',
  footer_text: 'Будем рады видеть вас снова ❤️',
  thank_you_text: 'Спасибо! Мы уже передали ваш отзыв управляющему и скоро разберёмся',
};

export const DEFAULT_PLATFORMS = [
  { id: 'google', name: 'Google', icon: 'G', url: '', enabled: true, position: 0 },
  { id: 'yandex', name: 'Яндекс Карты', icon: 'Я', url: '', enabled: true, position: 1 },
  { id: '2gis', name: '2GIS', icon: '2', url: '', enabled: true, position: 2 },
  { id: 'tripadvisor', name: 'Tripadvisor', icon: '★', url: '', enabled: true, position: 3 },
];

export const FEEDBACK_STATUSES = ['new', 'in_progress', 'resolved'];

// URL fields may be long; everything else is short display text.
const URL_KEYS = new Set(['hero_image_url', 'menu_button_url']);

// ── Small helpers ─────────────────────────────────────────────────────────────

export function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export function cleanString(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** http(s) URLs always; root-relative paths ("/qr/menu", "/uploads/x.jpg") only when allowed. */
export function isSafeUrl(value, { allowRelative = false } = {}) {
  if (!value) return true;
  if (allowRelative && value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Numeric chat ids (negative for groups/supergroups) or a public @channel username. */
export function isValidChatId(value) {
  return /^(-?\d{1,20}|@[A-Za-z0-9_]{5,32})$/.test(value);
}

export function isValidBotToken(value) {
  return /^\d{5,15}:[A-Za-z0-9_-]{30,}$/.test(value);
}

// ── Config normalisation ──────────────────────────────────────────────────────

function pickContentStrings(stored) {
  const result = {};
  for (const key of Object.keys(DEFAULT_CONTENT)) {
    if (typeof stored?.[key] === 'string') result[key] = stored[key];
  }
  return result;
}

/** Always returns the 4 known platforms, merged with stored overrides and sorted by position. */
export function mergePlatforms(list) {
  const stored = Array.isArray(list) ? list : [];
  return DEFAULT_PLATFORMS.map((def) => {
    const s = stored.find((p) => p && p.id === def.id) ?? {};
    return {
      id: def.id,
      name: typeof s.name === 'string' && s.name.trim() ? s.name : def.name,
      icon: typeof s.icon === 'string' && s.icon.trim() ? s.icon : def.icon,
      url: typeof s.url === 'string' ? s.url : '',
      enabled: typeof s.enabled === 'boolean' ? s.enabled : def.enabled,
      position: Number.isInteger(s.position) ? s.position : def.position,
    };
  })
    .sort((a, b) => a.position - b.position)
    .map((p, index) => ({ ...p, position: index }));
}

export function normalizeConfig(row) {
  return {
    content: { ...DEFAULT_CONTENT, ...pickContentStrings(row?.content) },
    platforms: mergePlatforms(row?.platforms),
    gating_enabled: row?.gating_enabled ?? true,
    rating_threshold: row?.rating_threshold ?? 3,
    telegram_bot_token_enc: row?.telegram_bot_token_enc ?? null,
    telegram_chat_id: row?.telegram_chat_id ?? '',
  };
}

export function sanitizeContent(input, current) {
  if (!input || typeof input !== 'object') throw badRequest('Некорректный контент страницы');
  const next = { ...current };
  for (const key of Object.keys(DEFAULT_CONTENT)) {
    if (input[key] === undefined) continue;
    next[key] = cleanString(input[key], URL_KEYS.has(key) ? 1000 : 500);
  }
  if (!isSafeUrl(next.hero_image_url, { allowRelative: true })) {
    throw badRequest('Ссылка на фото должна начинаться с https:// или /');
  }
  if (!next.menu_button_url) next.menu_button_url = DEFAULT_CONTENT.menu_button_url;
  if (!isSafeUrl(next.menu_button_url, { allowRelative: true })) {
    throw badRequest('Ссылка кнопки меню должна начинаться с https:// или /');
  }
  return next;
}

export function sanitizePlatforms(input) {
  if (!Array.isArray(input)) throw badRequest('Список площадок должен быть массивом');
  const cleaned = input.map((p) => {
    const url = cleanString(p?.url, 1000);
    if (!isSafeUrl(url)) {
      throw badRequest(`Ссылка площадки «${cleanString(p?.name, 60) || p?.id}» должна начинаться с https://`);
    }
    return {
      id: p?.id,
      name: cleanString(p?.name, 60),
      icon: cleanString(p?.icon, 2),
      url,
      enabled: p?.enabled === true,
      position: Number.isInteger(p?.position) ? p.position : 0,
    };
  });
  return mergePlatforms(cleaned);
}

// ── Secret storage (AES-256-GCM) ──────────────────────────────────────────────

function getEncryptionKey() {
  // QR_SECRETS_KEY is preferred: rotating JWT_SECRET would otherwise make the stored token unreadable.
  const secret = process.env.QR_SECRETS_KEY || JWT_SECRET;
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':');
}

export function decryptSecret(stored) {
  if (!stored) return null;
  try {
    const [version, iv, tag, data] = stored.split(':');
    if (version !== 'v1') return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    console.error('QR landing: could not decrypt the Telegram bot token (encryption key changed?)');
    return null;
  }
}

// ── Views ─────────────────────────────────────────────────────────────────────

/** What the public page receives. Never includes the bot token or the chat id. */
export function toPublicView(config) {
  return {
    content: config.content,
    platforms: config.platforms
      .filter((p) => p.enabled)
      .map(({ id, name, icon, url }) => ({ id, name, icon, url })),
    gating_enabled: config.gating_enabled,
    rating_threshold: config.rating_threshold,
  };
}

/** What the admin panel receives. The token itself is never returned, only a masked hint. */
export function toAdminView(config) {
  const token = decryptSecret(config.telegram_bot_token_enc);
  return {
    content: config.content,
    platforms: config.platforms,
    gating_enabled: config.gating_enabled,
    rating_threshold: config.rating_threshold,
    telegram_chat_id: config.telegram_chat_id,
    telegram_token_set: Boolean(token),
    telegram_token_hint: token ? `••••${token.slice(-4)}` : null,
  };
}

// ── Telegram ──────────────────────────────────────────────────────────────────

export function formatNegativeFeedback({ rating, platform, table, comment, contact }) {
  return [
    `⚠️ Негативный отзыв (Оценка: ${rating}/5)`,
    `Площадка: ${platform}`,
    `Стол: ${table || ''}`,
    `Комментарий: ${comment}`,
    `Контакт: ${contact || ''}`,
  ].join('\n');
}

/** Sends plain text (no parse_mode) so guest input never breaks Markdown/HTML parsing. */
export async function sendTelegramMessage(token, chatId, text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok) {
      throw new Error(data?.description || `Telegram API error ${response.status}`);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Telegram не ответил за 10 секунд');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
