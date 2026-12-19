import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, Send, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";
import { qrLandingAdminApi, type QrDraft } from "@/lib/qr-landing.ts";
import { Toggle, adminInputClass } from "./fields.tsx";

const THRESHOLD_OPTIONS = [1, 2, 3, 4] as const;

export default function TelegramTab({
  draft,
  telegramConfigured,
  onChange,
}: {
  draft: QrDraft;
  telegramConfigured: boolean;
  onChange: (patch: Partial<QrDraft>) => void;
}) {
  const [testing, setTesting] = useState(false);

  const handleTest = async () => {
    setTesting(true);
    try {
      await qrLandingAdminApi.sendTest();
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
            Низкие оценки не уходят на карты: они сохраняются в разделе{" "}
            <Link to="/admin/reviews" className="underline">
              «Отзывы»
            </Link>{" "}
            и отправляются менеджерам в Telegram. Если выключить — все гости переходят на выбранную площадку.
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
              Оценка ≤ {value} — отзыв уходит управляющему
            </option>
          ))}
        </select>
      </label>

      <div className="border-t border-border pt-6 space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl p-4 text-sm",
            telegramConfigured
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              : "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
          )}
        >
          {telegramConfigured ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <TriangleAlert className="w-5 h-5 shrink-0" />
          )}
          <div>
            <p className="font-medium">
              {telegramConfigured ? "Telegram подключён через @mado_uzbot" : "Telegram не настроен"}
            </p>
            <p className="text-xs mt-1 opacity-90">
              {telegramConfigured
                ? "Отзывы приходят в ту же группу, что и отзывы из бота."
                : "Добавьте TELEGRAM_BOT_TOKEN и TELEGRAM_REVIEWS_CHAT_ID в server/.env (те же значения, что BOT_TOKEN и REVIEWS_GROUP_ID у бота) и перезапустите сервер. До этого отзывы сохраняются только в разделе «Отзывы»."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleTest()}
          disabled={testing || !telegramConfigured}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {testing ? "Отправка..." : "Отправить тестовое сообщение"}
        </button>
      </div>
    </div>
  );
}
