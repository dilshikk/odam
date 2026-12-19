import { useEffect, useState } from "react";
import { AlertCircle, Check, ExternalLink, Save } from "lucide-react";
import { toast } from "sonner";
import {
  qrLandingAdminApi,
  toQrDraft,
  type QrAdminConfig,
  type QrContent,
  type QrDraft,
  type QrTranslatableKey,
  type QrTranslationLang,
} from "@/lib/qr-landing.ts";
import ContentTab from "./_components/content-tab.tsx";
import PlatformsTab from "./_components/platforms-tab.tsx";
import TelegramTab from "./_components/telegram-tab.tsx";

const TABS = ["Контент", "Площадки", "Telegram и фильтр"] as const;
type Tab = (typeof TABS)[number];

export default function QrLandingAdminPage() {
  const [activeTab, setActiveTab] = useState<Tab>("Контент");
  const [saved, setSaved] = useState<QrAdminConfig | null>(null);
  const [draft, setDraft] = useState<QrDraft | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    qrLandingAdminApi
      .get()
      .then((config) => {
        setSaved(config);
        setDraft(toQrDraft(config));
      })
      .catch((err: unknown) =>
        setLoadError(err instanceof Error ? err.message : "Не удалось загрузить настройки")
      );
  }, []);

  const patchDraft = (patch: Partial<QrDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setContent = (key: keyof QrContent, value: string) =>
    setDraft((d) => (d ? { ...d, content: { ...d.content, [key]: value } } : d));
  const setTranslation = (lang: QrTranslationLang, key: QrTranslatableKey, value: string) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            translations: { ...d.translations, [lang]: { ...d.translations[lang], [key]: value } },
          }
        : d
    );

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const next = await qrLandingAdminApi.update(draft);
      setSaved(next);
      setDraft(toQrDraft(next));
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не удалось сохранить настройки");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">QR-лендинг</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Первый экран после сканирования QR-кода. Негативные отзывы попадают в раздел «Отзывы»
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/qr"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Открыть
          </a>
          <button
            onClick={() => void handleSave()}
            disabled={saving || !draft}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            ) : justSaved ? (
              <Check className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? "Сохранение..." : justSaved ? "Сохранено!" : "Сохранить"}
          </button>
        </div>
      </div>

      <div className="flex gap-0 border-b border-border overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl p-4 sm:p-6">
        {loadError ? (
          <div className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
            <AlertCircle className="w-4 h-4" />
            {loadError}
          </div>
        ) : !draft || !saved ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
            ))}
          </div>
        ) : activeTab === "Контент" ? (
          <ContentTab
            content={draft.content}
            translations={draft.translations}
            onChange={setContent}
            onTranslationChange={setTranslation}
          />
        ) : activeTab === "Площадки" ? (
          <PlatformsTab platforms={draft.platforms} onChange={(platforms) => patchDraft({ platforms })} />
        ) : (
          <TelegramTab
            draft={draft}
            telegramConfigured={saved.telegram_configured}
            onChange={patchDraft}
          />
        )}
      </div>
    </div>
  );
}
