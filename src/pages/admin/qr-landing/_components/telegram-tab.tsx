import { useState } from "react";
import { Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { qrLandingAdminApi, type QrAdminConfig, type QrDraft } from "@/lib/qr-landing.ts";
import { Field, Toggle, adminInputClass } from "./fields.tsx";

const THRESHOLD_OPTIONS = [1, 2, 3, 4] as const;

export default function TelegramTab({
  draft,
  saved,
  onChange,
}: {
  draft: QrDraft;
  saved: QrAdminConfig;
  onChange: (patch: Partial<QrDraft>) => void;
}) {
  const [testing, setTesting] = useState(false);
  const tokenIsSet = saved.telegram_token_set && !draft.clear_telegram_bot_token;

  const handleTest = async () => {
    setTesting(true);
    try {
      await qrLandingAdminApi.sendTest({
        telegram_bot_token: draft.telegram_bot_token.trim() || undefined,
        telegram_chat_id: draft.telegram_chat_id.trim() || undefined,
      });
      toast.success("Тестовое сообщение отправлено — проверьте группу");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось отправить сообщение");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Фильтрация отзывов</p>
          <p className="text-xs text-muted-foreground mt-1">
            Низкие оценки не уходят на карты, а сохраняются и отправляются менеджерам в Telegram. Если
            выключить — все гости переходят на выбранную площадку.
          </p>
        </div>
        <Toggle
          checked={draft.gating_enabled}
          onChange={(gating_enabled) => onChange({ gating_enabled })}
          label="Фильтрация отзывов"
        />
      </div>

      <label className="block">
        <span className="text-sm font-medium text-foreground mb-1.5 block">Порог перехвата</span>
        <select
          value={draft.rating_threshold}
          onChange={(e) => onChange({ rating_threshold: Number(e.target.value) })}
          disabled={!draft.gating_enabled}
          className={adminInputClass}
        >
          {THRESHOLD_OPTIONS.map((value) => (
            <option key={value} value={value}>
              Оценка ≤ {value} — внутренний отзыв
            </option>
          ))}
        </select>
      </label>

      <div className="border-t border-border pt-6 space-y-4">
        <div>
          <Field
            label="Telegram Bot Token"
            type="password"
            value={draft.telegram_bot_token}
            onChange={(telegram_bot_token) => onChange({ telegram_bot_token, clear_telegram_bot_token: false })}
            placeholder={tokenIsSet ? `Сохранён (${saved.telegram_token_hint}) — введите новый, чтобы заменить` : "123456789:AAH..."}
            hint="Хранится в зашифрованном виде и никогда не показывается после сохранения. Получить токен: @BotFather → /newbot"
          />
          {tokenIsSet && !draft.telegram_bot_token && (
            <button
              type="button"
              onClick={() => onChange({ clear_telegram_bot_token: true })}
              className="mt-2 flex items-center gap-1.5 text-xs text-red-500 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Удалить сохранённый токен
            </button>
          )}
          {draft.clear_telegram_bot_token && (
            <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">Токен будет удалён после сохранения</p>
          )}
        </div>

        <Field
          label="Telegram Group / Chat ID"
          value={draft.telegram_chat_id}
          onChange={(telegram_chat_id) => onChange({ telegram_chat_id })}
          placeholder="-1001234567890"
          hint="Для групп и супергрупп ID отрицательный. Добавьте бота в группу и узнайте ID, например, через @getidsbot"
        />

        <button
          type="button"
          onClick={() => void handleTest()}
          disabled={testing}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer disabled:opacity-50"
        >
          {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {testing ? "Отправка..." : "Отправить тестовое сообщение"}
        </button>
        <p className="text-xs text-muted-foreground">
          Тест использует введённые выше значения, а если поля пустые — сохранённые.
        </p>
      </div>
    </div>
  );
}
