import type { LangCode } from "@/hooks/use-language.ts";
import { QR_DEFAULT_TEXTS } from "@/lib/i18n/qr.ts";
import {
  QR_TRANSLATABLE_KEYS,
  type QrContent,
  type QrTranslatableKey,
  type QrTranslations,
} from "@/lib/qr-landing.ts";

/**
 * Picks each page text for the guest's language:
 * 1. the admin's translation, 2. the standard translation if the Russian text was never edited,
 * 3. the Russian text the admin wrote.
 */
export function resolveQrContent(
  content: QrContent,
  translations: QrTranslations | undefined,
  lang: LangCode
): QrContent {
  if (lang === "ru") return content;
  const resolved = { ...content };
  for (const key of QR_TRANSLATABLE_KEYS) {
    resolved[key] = pickText(content, translations, lang, key);
  }
  return resolved;
}

function pickText(
  content: QrContent,
  translations: QrTranslations | undefined,
  lang: Exclude<LangCode, "ru">,
  key: QrTranslatableKey
): string {
  const translated = translations?.[lang]?.[key]?.trim();
  if (translated) return translated;
  const russian = content[key];
  if (!russian || russian === QR_DEFAULT_TEXTS.ru[key]) return QR_DEFAULT_TEXTS[lang][key];
  return russian;
}
