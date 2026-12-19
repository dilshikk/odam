import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import type { QrAdminPlatform } from "@/lib/qr-landing.ts";
import { Field, Toggle } from "./fields.tsx";

export default function PlatformsTab({
  platforms,
  onChange,
}: {
  platforms: QrAdminPlatform[];
  onChange: (next: QrAdminPlatform[]) => void;
}) {
  const update = (id: string, patch: Partial<QrAdminPlatform>) =>
    onChange(platforms.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= platforms.length) return;
    const next = [...platforms];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next.map((p, position) => ({ ...p, position })));
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Гости видят только включённые площадки, в этом порядке. Ссылка — страница, где можно оставить
        отзыв о вашем ресторане.
      </p>
      {platforms.map((platform, index) => (
        <div
          key={platform.id}
          className={cn(
            "rounded-xl border border-border p-4 space-y-3 transition-opacity",
            !platform.enabled && "opacity-60"
          )}
        >
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-semibold">
              {platform.icon}
            </span>
            <span className="flex-1 font-medium truncate">{platform.name}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                className="p-1.5 rounded-md hover:bg-muted cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Выше"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === platforms.length - 1}
                className="p-1.5 rounded-md hover:bg-muted cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Ниже"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
            <Toggle
              checked={platform.enabled}
              onChange={(enabled) => update(platform.id, { enabled })}
              label={`Показывать ${platform.name}`}
            />
          </div>
          <div className="grid sm:grid-cols-[1fr_2fr] gap-3">
            <Field label="Название" value={platform.name} onChange={(name) => update(platform.id, { name })} />
            <Field
              label="Ссылка для отзыва"
              type="url"
              value={platform.url}
              onChange={(url) => update(platform.id, { url })}
              placeholder="https://..."
            />
          </div>
          {platform.enabled && !platform.url && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Без ссылки гости с оценкой 4–5 не смогут перейти на эту площадку
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
