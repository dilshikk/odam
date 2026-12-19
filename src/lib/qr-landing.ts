/**
 * QR landing page: shared types, defaults and the admin API.
 * Server side: server/src/routes/qrLanding.js (+ server/src/lib/qrLanding.js).
 * Config is stored in the `settings` table; negative feedback goes to `reviews` (source "QR").
 */
import api from "@/lib/api.ts";
import type { LangCode } from "@/hooks/use-language.ts";

export type QrPlatformId = "google" | "yandex" | "2gis" | "tripadvisor";

export type QrContent = {
  hero_image_url: string;
  restaurant_name: string;
  subtitle: string;
  reviews_title: string;
  reviews_subtitle: string;
  menu_button_text: string;
  menu_button_url: string;
  footer_text: string;
  thank_you_text: string;
};

/** Text fields the admin can translate. Russian is the base language stored in `content`. */
export const QR_TRANSLATABLE_KEYS = [
  "restaurant_name",
  "subtitle",
  "reviews_title",
  "reviews_subtitle",
  "menu_button_text",
  "footer_text",
  "thank_you_text",
] as const satisfies readonly (keyof QrContent)[];

export type QrTranslatableKey = (typeof QR_TRANSLATABLE_KEYS)[number];
export type QrTranslationLang = Exclude<LangCode, "ru">;
export type QrTranslations = Partial<Record<QrTranslationLang, Partial<Record<QrTranslatableKey, string>>>>;

/** Platform as the public page sees it (only enabled ones are sent). */
export type QrPublicPlatform = {
  id: QrPlatformId;
  name: string;
  icon: string;
  url: string;
};

export type QrPublicConfig = {
  content: QrContent;
  translations?: QrTranslations;
  platforms: QrPublicPlatform[];
  gating_enabled: boolean;
  rating_threshold: number;
};

export type QrAdminPlatform = QrPublicPlatform & { enabled: boolean; position: number };

/** Editable part of the config (the admin form state). */
export type QrDraft = {
  content: QrContent;
  translations: QrTranslations;
  platforms: QrAdminPlatform[];
  gating_enabled: boolean;
  rating_threshold: number;
};

/** Telegram credentials live in server/.env; the admin only learns whether they are set. */
export type QrAdminConfig = Omit<QrDraft, "translations"> & {
  translations?: QrTranslations;
  telegram_configured: boolean;
};

export type QrFeedbackPayload = {
  platform: QrPlatformId;
  rating: number;
  comment: string;
  contact: string;
  table: string;
};

export type QrFeedbackResult = { action: "redirect"; url: string | null } | { action: "internal"; id: number };

export const QR_MENU_PATH = "/qr/menu";

/** Used while the page loads or if the API is unreachable, so guests can always open the menu. */
export const DEFAULT_QR_CONTENT: QrContent = {
  hero_image_url:
    "https://images.unsplash.com/photo-1663530761401-15eefb544889?auto=format&fit=crop&w=1080&q=80",
  restaurant_name: "RESTAURANT NAME",
  subtitle: "Спасибо, что посетили нас!",
  reviews_title: "Поделитесь впечатлениями",
  reviews_subtitle: "Ваш отзыв помогает нам становиться лучше",
  menu_button_text: "Посмотреть меню",
  menu_button_url: QR_MENU_PATH,
  footer_text: "Будем рады видеть вас снова ❤️",
  thank_you_text: "Спасибо! Мы уже передали ваш отзыв управляющему и скоро разберёмся",
};

export function toQrDraft(config: QrAdminConfig): QrDraft {
  return {
    content: config.content,
    translations: config.translations ?? {},
    platforms: config.platforms,
    gating_enabled: config.gating_enabled,
    rating_threshold: config.rating_threshold,
  };
}

export const qrLandingAdminApi = {
  get: () => api.request("/qr-landing/admin") as Promise<QrAdminConfig>,

  update: (payload: Partial<QrDraft>) =>
    api.request("/qr-landing/admin", { method: "PUT", body: JSON.stringify(payload) }) as Promise<QrAdminConfig>,

  sendTest: () =>
    api.request("/qr-landing/admin/telegram/test", { method: "POST" }) as Promise<{ ok: boolean }>,
};
