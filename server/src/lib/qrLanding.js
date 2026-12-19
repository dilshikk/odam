// ── Defaults ──────────────────────────────────────────────────────────────────

/** The QR landing config is one JSON value in the existing `settings` table. */
export const QR_SETTINGS_KEY = 'qr_landing';

/** `reviews.source` for negative feedback left on the QR page. */
export const QR_REVIEW_SOURCE = 'QR';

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

// URL fields may be long; everything else is short display text.
const URL_KEYS = new Set(['hero_image_url', 'menu_button_url']);

/** Russian lives in `content`; these languages get optional per-field translations. */
const TRANSLATION_LANGS = ['uz', 'en', 'tr'];
const TRANSLATABLE_KEYS = [
  'restaurant_name',
  'subtitle',
  'reviews_title',
  'reviews_subtitle',
  'menu_button_text',
  'footer_text',
  'thank_you_text',
];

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

function isValidThreshold(value) {
  return Number.isInteger(value) && value >= 1 && value <= 4;
}

// ── Config normalisation ──────────────────────────────────────────────────────

function pickContentStrings(stored) {
  const result = {};
  for (const key of Object.keys(DEFAULT_CONTENT)) {
    if (typeof stored?.[key] === 'string') result[key] = stored[key];
  }
  return result;
}

/** Keeps only known languages and fields; empty strings are dropped so the page falls back. */
export function sanitizeTranslations(input) {
  const result = {};
  if (!input || typeof input !== 'object') return result;
  for (const lang of TRANSLATION_LANGS) {
    const source = input[lang];
    if (!source || typeof source !== 'object') continue;
    const fields = {};
    for (const key of TRANSLATABLE_KEYS) {
      const value = cleanString(source[key], 500);
      if (value) fields[key] = value;
    }
    if (Object.keys(fields).length > 0) result[lang] = fields;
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

/** `stored` is the parsed JSON from settings (or undefined on first run). */
export function normalizeConfig(stored) {
  return {
    content: { ...DEFAULT_CONTENT, ...pickContentStrings(stored?.content) },
    translations: sanitizeTranslations(stored?.translations),
    platforms: mergePlatforms(stored?.platforms),
    gating_enabled: typeof stored?.gating_enabled === 'boolean' ? stored.gating_enabled : true,
    rating_threshold: isValidThreshold(stored?.rating_threshold) ? stored.rating_threshold : 3,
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

export function sanitizeThreshold(value) {
  const threshold = Number(value);
  if (!isValidThreshold(threshold)) throw badRequest('Порог оценки должен быть от 1 до 4');
  return threshold;
}

// ── Views ─────────────────────────────────────────────────────────────────────

/** What the public page receives. */
export function toPublicView(config) {
  return {
    content: config.content,
    translations: config.translations,
    platforms: config.platforms
      .filter((p) => p.enabled)
      .map(({ id, name, icon, url }) => ({ id, name, icon, url })),
    gating_enabled: config.gating_enabled,
    rating_threshold: config.rating_threshold,
  };
}

/** What the admin panel receives. Telegram credentials live in .env and are never sent. */
export function toAdminView(config) {
  return { ...config, telegram_configured: getTelegramTarget() !== null };
}

// ── Telegram (same bot and group as @mado_uzbot) ──────────────────────────────

/** Read at call time so a changed .env only needs a restart, never a DB edit. */
export function getTelegramTarget() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_REVIEWS_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}

/** Mirrors the bot's "⭐ Отзыв #id 🚨" format so managers see one style in the group. */
export function formatNegativeFeedback({ id, rating, platform, table, comment, contact }) {
  return [
    `⭐ Отзыв с QR-страницы #${id} 🚨`,
    `${'⭐'.repeat(rating)} (${rating}/5)`,
    '',
    `Площадка: ${platform}`,
    `Стол: ${table || '—'}`,
    `Контакт: ${contact || '—'}`,
    '',
    `📝 ${comment}`,
  ].join('\n');
}

// The server's first connection to api.telegram.org sometimes hangs for ~5 s while the next
// ones succeed, so each attempt has a short timeout and a failed one is retried.
const TELEGRAM_ATTEMPTS = 3;
const TELEGRAM_ATTEMPT_TIMEOUT_MS = 8_000;
const TELEGRAM_RETRY_DELAYS_MS = [1_000, 3_000];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class TelegramRejectedError extends Error {}

async function sendOnce({ token, chatId }, text) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TELEGRAM_ATTEMPT_TIMEOUT_MS);
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok) {
      const message = data?.description || `Telegram API error ${response.status}`;
      // A wrong token or chat id (4xx) will fail every time; only rate limits and server errors are retried
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        throw new TelegramRejectedError(message);
      }
      throw new Error(message);
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`Telegram не ответил за ${TELEGRAM_ATTEMPT_TIMEOUT_MS / 1000} секунд`);
    }
    // Node reports network failures as "fetch failed" with the real reason in `cause`
    if (error.cause?.code) throw new Error(`${error.message} (${error.cause.code})`);
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** Sends plain text (no parse_mode) so guest input never breaks Markdown/HTML parsing. */
export async function sendTelegramMessage(target, text) {
  let lastError;
  for (let attempt = 1; attempt <= TELEGRAM_ATTEMPTS; attempt++) {
    try {
      return await sendOnce(target, text);
    } catch (error) {
      lastError = error;
      if (error instanceof TelegramRejectedError || attempt === TELEGRAM_ATTEMPTS) break;
      console.warn(`Telegram attempt ${attempt} failed: ${error.message}, retrying`);
      await sleep(TELEGRAM_RETRY_DELAYS_MS[attempt - 1]);
    }
  }
  throw lastError;
}
