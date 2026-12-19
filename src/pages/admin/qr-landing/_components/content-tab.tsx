import { useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api.ts";
import { getPublicFileUrl } from "@/lib/public-api.ts";
import type { QrContent } from "@/lib/qr-landing.ts";
import { Field, TextAreaField } from "./fields.tsx";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export default function ContentTab({
  content,
  onChange,
}: {
  content: QrContent;
  onChange: (key: keyof QrContent, value: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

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
        label="Название ресторана"
        value={content.restaurant_name}
        onChange={(v) => onChange("restaurant_name", v)}
        placeholder="MADO"
      />
      <Field
        label="Подзаголовок"
        value={content.subtitle}
        onChange={(v) => onChange("subtitle", v)}
        placeholder="Спасибо, что посетили нас!"
      />
      <Field
        label="Заголовок блока отзывов"
        value={content.reviews_title}
        onChange={(v) => onChange("reviews_title", v)}
      />
      <Field
        label="Подзаголовок блока отзывов"
        value={content.reviews_subtitle}
        onChange={(v) => onChange("reviews_subtitle", v)}
      />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field
          label="Текст кнопки меню"
          value={content.menu_button_text}
          onChange={(v) => onChange("menu_button_text", v)}
        />
        <Field
          label="Ссылка кнопки меню"
          value={content.menu_button_url}
          onChange={(v) => onChange("menu_button_url", v)}
          placeholder="/qr/menu"
          hint="GET-параметры из QR-ссылки (например ?table=5) добавятся автоматически"
        />
      </div>
      <Field
        label="Текст в футере"
        value={content.footer_text}
        onChange={(v) => onChange("footer_text", v)}
      />
      <TextAreaField
        label="Сообщение после негативного отзыва"
        value={content.thank_you_text}
        onChange={(v) => onChange("thank_you_text", v)}
      />
    </div>
  );
}
