import { useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";
import api from "@/lib/api.ts";
import { LANG_OPTIONS, type LangCode } from "@/hooks/use-language.ts";
import { QR_DEFAULT_TEXTS } from "@/lib/i18n/qr.ts";
import { getPublicFileUrl } from "@/lib/public-api.ts";
import type {
  QrContent,
  QrTranslatableKey,
  QrTranslationLang,
  QrTranslations,
} from "@/lib/qr-landing.ts";
import { Field, TextAreaField } from "./fields.tsx";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export default function ContentTab({
  content,
  translations,
  onChange,
  onTranslationChange,
}: {
  content: QrContent;
  translations: QrTranslations;
  onChange: (key: keyof QrContent, value: string) => void;
  onTranslationChange: (lang: QrTranslationLang, key: QrTranslatableKey, value: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [lang, setLang] = useState<LangCode>("ru");

  const textValue = (key: QrTranslatableKey) =>
    lang === "ru" ? content[key] : (translations[lang]?.[key] ?? "");

  const setText = (key: QrTranslatableKey, value: string) => {
    if (lang === "ru") onChange(key, value);
    else onTranslationChange(lang, key, value);
  };

  // An empty translation shows the guest this text, so it is the most honest placeholder
  const textPlaceholder = (key: QrTranslatableKey, ruPlaceholder?: string) => {
    if (lang === "ru") return ruPlaceholder;
    const russian = content[key];
    return !russian || russian === QR_DEFAULT_TEXTS.ru[key] ? QR_DEFAULT_TEXTS[lang][key] : russian;
  };

  const textField = (key: QrTranslatableKey, label: string, ruPlaceholder?: string) => (
    <Field
      label={label}
      value={textValue(key)}
      onChange={(v) => setText(key, v)}
      placeholder={textPlaceholder(key, ruPlaceholder)}
    />
  );

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_BYTES) {
      toast.error("Выберите изображение до 10 МБ");
      return;
    }
    setUploading(true);
    try {
      // Reuses the media library upload, so the photo also appears in «Медиатека»
      const url = await api.uploadDishImage(file);
      onChange("hero_image_url", url);
      toast.success("Фото загружено. Не забудьте сохранить изменения");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось загрузить фото");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="text-sm font-medium text-foreground mb-1.5 block">Фото в шапке</span>
        <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
          <div className="w-full sm:w-48 aspect-[16/10] rounded-lg bg-[#1F2A24] p-1.5 shrink-0">
            {content.hero_image_url ? (
              <img
                src={getPublicFileUrl(content.hero_image_url)}
                alt="Фото в шапке"
                className="w-full h-full object-cover rounded-md"
              />
            ) : (
              <div className="w-full h-full rounded-md border border-dashed border-white/25" />
            )}
          </div>
          <div className="flex-1 space-y-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer disabled:opacity-50"
            >
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageUp className="w-4 h-4" />}
              {uploading ? "Загрузка..." : "Загрузить фото"}
            </button>
            <Field
              label="или ссылка на фото"
              value={content.hero_image_url}
              onChange={(v) => onChange("hero_image_url", v)}
              placeholder="https://..."
            />
          </div>
        </div>
      </div>

      <Field
        label="Ссылка кнопки меню"
        value={content.menu_button_url}
        onChange={(v) => onChange("menu_button_url", v)}
        placeholder="/qr/menu"
        hint="GET-параметры из QR-ссылки (например ?table=5) добавятся автоматически"
      />

      <div className="border-t border-border pt-5 space-y-5">
        <div className="space-y-2">
          <span className="text-sm font-medium text-foreground block">Тексты страницы</span>
          <div className="inline-flex rounded-lg bg-muted p-1">
            {LANG_OPTIONS.map((option) => (
              <button
                key={option.code}
                type="button"
                onClick={() => setLang(option.code)}
                className={cn(
                  "px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer",
                  lang === option.code
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {option.flag} {option.label}
              </button>
            ))}
          </div>
          {lang !== "ru" && (
            <p className="text-xs text-muted-foreground">
              Пустое поле — гость увидит текст из подсказки (стандартный перевод или русский текст).
            </p>
          )}
        </div>

        {textField("restaurant_name", "Название ресторана", "MADO")}
        {textField("subtitle", "Подзаголовок", "Спасибо, что посетили нас!")}
        {textField("reviews_title", "Заголовок блока отзывов")}
        {textField("reviews_subtitle", "Подзаголовок блока отзывов")}
        {textField("menu_button_text", "Текст кнопки меню")}
        {textField("footer_text", "Текст в футере")}
        <TextAreaField
          label="Сообщение после негативного отзыва"
          value={textValue("thank_you_text")}
          onChange={(v) => setText("thank_you_text", v)}
          placeholder={textPlaceholder("thank_you_text")}
        />
      </div>
    </div>
  );
}
