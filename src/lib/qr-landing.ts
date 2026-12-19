/**
 * QR landing page: shared types, defaults and the admin API.
 * Server side: server/src/routes/qrLanding.js (+ server/src/lib/qrLanding.js).
 */
import api from "@/lib/api.ts";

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

/** Platform as the public page sees it (only enabled ones are sent). */
export type QrPublicPlatform = {
  id: QrPlatformId;
  name: string;
  icon: string;
  url: string;
};

export type QrPublicConfig = {
  content: QrContent;
  platforms: QrPublicPlatform[];
  gating_enabled: boolean;
  rating_threshold: number;
};

export type QrAdminPlatform = QrPublicPlatform & { enabled: boolean; position: number };

/** Admin view. The bot token is never returned — only whether it is set and its last 4 chars. */
export type QrAdminConfig = {
  content: QrContent;
  platforms: QrAdminPlatform[];
  gating_enabled: boolean;
  rating_threshold: number;
  telegram_chat_id: string;
  telegram_token_set: boolean;
  telegram_token_hint: string | null;
};

export type QrAdminUpdate = {
  content?: QrContent;
  platforms?: QrAdminPlatform[];
  gating_enabled?: boolean;
  rating_threshold?: number;
  telegram_chat_id?: string;
  telegram_bot_token?: string;
  clear_telegram_bot_token?: boolean;
};

/** Editable state of the admin form. `telegram_bot_token` is a new value to save ("" = keep). */
export type QrDraft = {
  content: QrContent;
  platforms: QrAdminPlatform[];
  gating_enabled: boolean;
  rating_threshold: number;
  telegram_chat_id: string;
  telegram_bot_token: string;
  clear_telegram_bot_token: boolean;
};

export type QrFeedbackStatus = "new" | "in_progress" | "resolved";
export type QrTelegramStatus = "pending" | "sent" | "failed" | "skipped";

export type QrFeedback = {
  id: number;
  platform: QrPlatformId;
  platform_name: string | null;
  rating: number;
  comment: string;
  contact: string | null;
  table_ref: string | null;
  telegram_status: QrTelegramStatus;
  telegram_error: string | null;
  status: QrFeedbackStatus;
  created_at: string;
};

export type QrFeedbackPage = { data: QrFeedback[]; total: number; limit: number; offset: number };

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

export const FEEDBACK_STATUS_LABELS: Record<QrFeedbackStatus, string> = {
  new: "Новый",
  in_progress: "В работе",
  resolved: "Решён",
};

export function toQrDraft(config: QrAdminConfig): QrDraft {
  return {
    content: config.content,
    platforms: config.platforms,
    gating_enabled: config.gating_enabled,
    rating_threshold: config.rating_threshold,
    telegram_chat_id: config.telegram_chat_id ?? "",
    telegram_bot_token: "",
    clear_telegram_bot_token: false,
  };
}

export const qrLandingAdminApi = {
  get: () => api.request("/qr-landing/admin") as Promise<QrAdminConfig>,

  update: (payload: QrAdminUpdate) =>
    api.request("/qr-landing/admin", { method: "PUT", body: JSON.stringify(payload) }) as Promise<QrAdminConfig>,

  /** Empty fields fall back to the saved token / chat id on the server. */
  sendTest: (payload: { telegram_bot_token?: string; telegram_chat_id?: string }) =>
    api.request("/qr-landing/admin/telegram/test", {
      method: "POST",
      body: JSON.stringify(payload),
    }) as Promise<{ ok: boolean }>,

  listFeedback: (params: { limit: number; offset: number; status?: QrFeedbackStatus }) => {
    const query = new URLSearchParams({ limit: String(params.limit), offset: String(params.offset) });
    if (params.status) query.set("status", params.status);
    return api.request(`/qr-landing/admin/feedback?${query.toString()}`) as Promise<QrFeedbackPage>;
  },

  updateFeedbackStatus: (id: number, status: QrFeedbackStatus) =>
    api.request(`/qr-landing/admin/feedback/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }) as Promise<{ id: number; status: QrFeedbackStatus }>,

  deleteFeedback: (id: number) =>
    api.request(`/qr-landing/admin/feedback/${id}`, { method: "DELETE" }) as Promise<{ message: string }>,
};
