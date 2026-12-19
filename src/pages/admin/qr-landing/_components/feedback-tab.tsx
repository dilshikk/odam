import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Inbox, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";
import {
  FEEDBACK_STATUS_LABELS,
  qrLandingAdminApi,
  type QrFeedback,
  type QrFeedbackStatus,
  type QrTelegramStatus,
} from "@/lib/qr-landing.ts";

const PAGE_SIZE = 20;
const STATUS_FILTERS: Array<{ value: QrFeedbackStatus | "all"; label: string }> = [
  { value: "all", label: "Все" },
  { value: "new", label: FEEDBACK_STATUS_LABELS.new },
  { value: "in_progress", label: FEEDBACK_STATUS_LABELS.in_progress },
  { value: "resolved", label: FEEDBACK_STATUS_LABELS.resolved },
];

const TELEGRAM_BADGE: Record<QrTelegramStatus, { label: string; className: string }> = {
  sent: { label: "Отправлен в Telegram", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400" },
  failed: { label: "Ошибка Telegram", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400" },
  skipped: { label: "Telegram не настроен", className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400" },
  pending: { label: "Отправка...", className: "bg-muted text-muted-foreground" },
};

function isFeedbackStatus(value: string): value is QrFeedbackStatus {
  return value in FEEDBACK_STATUS_LABELS;
}

export default function FeedbackTab() {
  const [filter, setFilter] = useState<QrFeedbackStatus | "all">("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [items, setItems] = useState<QrFeedback[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (offset: number) => {
      const page = await qrLandingAdminApi.listFeedback({
        limit: PAGE_SIZE,
        offset,
        status: filter === "all" ? undefined : filter,
      });
      setTotal(page.total);
      setItems((prev) => (offset === 0 ? page.data : [...prev, ...page.data]));
    },
    [filter]
  );

  useEffect(() => {
    setLoading(true);
    setError(null);
    load(0)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Не удалось загрузить отзывы"))
      .finally(() => setLoading(false));
  }, [load, reloadKey]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      await load(items.length);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось загрузить отзывы");
    } finally {
      setLoadingMore(false);
    }
  };

  const changeStatus = async (id: number, status: QrFeedbackStatus) => {
    try {
      await qrLandingAdminApi.updateFeedbackStatus(id, status);
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось изменить статус");
    }
  };

  const remove = async (id: number) => {
    try {
      await qrLandingAdminApi.deleteFeedback(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((t) => Math.max(0, t - 1));
      toast.success("Отзыв удалён");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось удалить отзыв");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer",
              filter === f.value
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {f.label}
          </button>
        ))}
        {!loading && <span className="ml-auto self-center text-xs text-muted-foreground">Всего: {total}</span>}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center text-center py-10 gap-3">
          <AlertCircle className="w-6 h-6 text-red-500" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="text-sm underline cursor-pointer"
          >
            Повторить
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center text-center py-12">
          <div className="p-3 rounded-full bg-muted mb-3">
            <Inbox className="w-6 h-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium">Внутренних отзывов пока нет</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Здесь появятся отзывы с низкой оценкой, которые гости оставили на QR-странице
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <FeedbackCard key={item.id} item={item} onStatus={changeStatus} onDelete={remove} />
          ))}
        </ul>
      )}

      {!loading && !error && items.length < total && (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={loadingMore}
          className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 cursor-pointer disabled:opacity-50"
        >
          {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
          Показать ещё
        </button>
      )}
    </div>
  );
}

function FeedbackCard({
  item,
  onStatus,
  onDelete,
}: {
  item: QrFeedback;
  onStatus: (id: number, status: QrFeedbackStatus) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const telegram = TELEGRAM_BADGE[item.telegram_status] ?? TELEGRAM_BADGE.pending;

  return (
    <li className="rounded-xl border border-border p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-0.5" aria-label={`Оценка ${item.rating} из 5`}>
          {[1, 2, 3, 4, 5].map((v) => (
            <Star
              key={v}
              className={cn("w-3.5 h-3.5", v <= item.rating ? "fill-amber-500 text-amber-500" : "text-muted-foreground/30")}
            />
          ))}
        </span>
        <span className="text-xs font-medium">{item.platform_name ?? item.platform}</span>
        {item.table_ref && <span className="text-xs text-muted-foreground">Стол {item.table_ref}</span>}
        <span className="text-xs text-muted-foreground ml-auto">
          {new Date(item.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}
        </span>
      </div>

      <p className="text-sm whitespace-pre-wrap break-words">{item.comment}</p>
      {item.contact && (
        <p className="text-xs text-muted-foreground">
          Контакт: <span className="text-foreground font-medium break-all">{item.contact}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn("text-[10px] font-semibold px-2 py-0.5 rounded-full", telegram.className)}
          title={item.telegram_error ?? undefined}
        >
          {telegram.label}
        </span>
        <select
          value={item.status}
          onChange={(e) => {
            const next = e.target.value;
            if (isFeedbackStatus(next)) void onStatus(item.id, next);
          }}
          className="ml-auto text-xs px-2 py-1.5 rounded-md border border-input bg-background cursor-pointer"
          aria-label="Статус отзыва"
        >
          {Object.entries(FEEDBACK_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {confirmDelete ? (
          <span className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void onDelete(item.id)}
              className="text-xs px-2 py-1.5 rounded-md bg-red-500 text-white cursor-pointer"
            >
              Удалить
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="text-xs px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer"
            >
              Отмена
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="p-1.5 rounded-md text-muted-foreground hover:text-red-500 hover:bg-muted cursor-pointer"
            aria-label="Удалить отзыв"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </li>
  );
}
