import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, ChevronRight } from "lucide-react";
import PageMeta from "@/components/page-meta.tsx";
import { cn } from "@/lib/utils.ts";
import { LANG_OPTIONS, useLanguage, type LangCode } from "@/hooks/use-language.ts";
import { qrText } from "@/lib/i18n/qr.ts";
import { getPublicFileUrl, publicApi } from "@/lib/public-api.ts";
import { DEFAULT_QR_CONTENT, type QrPublicPlatform } from "@/lib/qr-landing.ts";
import ReviewSheet from "./_components/review-sheet.tsx";
import { resolveQrContent } from "./_lib/content.ts";
import { buildMenuLink } from "./_lib/menu-link.ts";

const menuButtonClass =
  "flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#B5915B] py-3.5 text-[15px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(181,145,91,0.9)] transition-colors hover:bg-[#A6824D] active:scale-[0.99]";

function isLangCode(value: string | null): value is LangCode {
  return LANG_OPTIONS.some((option) => option.code === value);
}

/** First screen after scanning the table QR code: thank-you hero, review platforms, menu button. */
export default function QrLandingPage() {
  const { lang, setLang } = useLanguage();
  const t = qrText[lang];
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState<QrPublicPlatform | null>(null);
  const closeSheet = useCallback(() => setSelected(null), []);

  // A QR code or link can force the language: /qr?table=5&lang=en
  const langParam = searchParams.get("lang");
  useEffect(() => {
    if (isLangCode(langParam)) setLang(langParam);
    // setLang is recreated on every render of the provider; run only when the link changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langParam]);

  const { data, isPending } = useQuery({
    queryKey: ["qr-landing", "public"],
    queryFn: publicApi.getQrLanding,
    staleTime: 60_000,
  });

  // If the API is down the guest still gets the default texts and a working menu button
  const content = resolveQrContent(data?.content ?? DEFAULT_QR_CONTENT, data?.translations, lang);
  const platforms = data?.platforms ?? [];
  const table = searchParams.get("table") ?? "";
  const menuLink = buildMenuLink(content.menu_button_url, searchParams);
  const menuLabel = (
    <>
      <BookOpen className="size-[18px]" strokeWidth={2} />
      {content.menu_button_text}
    </>
  );

  return (
    <div className="min-h-screen bg-[#F4F3F0] p-3 sm:flex sm:items-start sm:justify-center sm:py-10">
      <PageMeta slug="qr" lang={lang} />

      <main className="mx-auto w-full max-w-[420px] rounded-[22px] border border-[#E7E5E0] bg-white px-3.5 pt-3.5 pb-5 font-sans text-[#1E1E1E] sm:shadow-[0_20px_50px_-30px_rgba(31,42,36,0.45)]">
        <div className="mb-3 flex justify-end gap-1" role="group" aria-label={t.language}>
          {LANG_OPTIONS.map((option) => (
            <button
              key={option.code}
              type="button"
              onClick={() => setLang(option.code)}
              aria-pressed={lang === option.code}
              className={cn(
                "cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                lang === option.code
                  ? "bg-[#1F2A24] text-[#F5ECDD]"
                  : "text-[#7A7A7A] hover:bg-[#F1EFEA]"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {isPending ? (
          <LandingSkeleton label={t.loading} />
        ) : (
          <>
            {/* Hero */}
            <motion.section
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="rounded-[18px] bg-[#1F2A24] p-2.5 pb-5"
            >
              {content.hero_image_url && (
                <img
                  src={getPublicFileUrl(content.hero_image_url)}
                  alt={content.restaurant_name}
                  className="aspect-[16/10] w-full rounded-[14px] object-cover"
                />
              )}
              <h1 className="mt-4 px-2 text-center text-[26px] leading-tight font-extrabold tracking-wide text-balance text-[#F5ECDD] uppercase">
                {content.restaurant_name}
              </h1>
              {content.subtitle && (
                <p className="mt-2 px-2 text-center text-[13px] text-[#F5ECDD]/85">{content.subtitle}</p>
              )}
            </motion.section>

            {/* Reviews */}
            {platforms.length > 0 && (
              <section className="pt-6">
                <h2 className="text-center text-[19px] font-semibold">{content.reviews_title}</h2>
                {content.reviews_subtitle && (
                  <p className="mt-2 text-center text-sm text-[#7A7A7A]">{content.reviews_subtitle}</p>
                )}
                <ul className="mt-4 space-y-3">
                  {platforms.map((platform, index) => (
                    <motion.li
                      key={platform.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, ease: "easeOut", delay: 0.12 + index * 0.06 }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(platform)}
                        className="flex w-full cursor-pointer items-center gap-4 rounded-xl border border-[#E6E4DF] bg-white px-3 py-3.5 text-left transition-colors hover:bg-[#FAF8F4] active:bg-[#F4F1EA]"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#F1EFEA] text-[15px] font-semibold">
                          {platform.icon}
                        </span>
                        <span className="flex-1 truncate text-[15px] font-medium">{platform.name}</span>
                        <ChevronRight className="size-4 shrink-0 text-[#8A8A8A]" />
                      </button>
                    </motion.li>
                  ))}
                </ul>
              </section>
            )}

            <div className="my-5 h-px bg-[#E6E4DF]" />

            {menuLink.kind === "internal" ? (
              <Link to={menuLink.to} className={menuButtonClass}>
                {menuLabel}
              </Link>
            ) : (
              <a href={menuLink.href} className={menuButtonClass}>
                {menuLabel}
              </a>
            )}

            {content.footer_text && (
              <p className="mt-3 text-center text-xs text-[#8A8A8A]">{content.footer_text}</p>
            )}
          </>
        )}
      </main>

      <AnimatePresence>
        {selected && (
          <ReviewSheet
            key={selected.id}
            platform={selected}
            gatingEnabled={data?.gating_enabled ?? true}
            threshold={data?.rating_threshold ?? 3}
            table={table}
            thankYouText={content.thank_you_text}
            onClose={closeSheet}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function LandingSkeleton({ label }: { label: string }) {
  return (
    <div className="animate-pulse" aria-label={label}>
      <div className="rounded-[18px] bg-[#1F2A24] p-2.5 pb-5">
        <div className="aspect-[16/10] w-full rounded-[14px] bg-white/10" />
        <div className="mx-auto mt-4 h-7 w-3/4 rounded bg-white/15" />
        <div className="mx-auto mt-3 h-3.5 w-1/2 rounded bg-white/10" />
      </div>
      <div className="mx-auto mt-6 h-5 w-2/3 rounded bg-[#EEEBE5]" />
      <div className="mx-auto mt-3 h-3.5 w-3/4 rounded bg-[#EEEBE5]" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[62px] rounded-xl border border-[#E6E4DF] bg-[#FAF9F6]" />
        ))}
      </div>
      <div className="my-5 h-px bg-[#E6E4DF]" />
      <div className="h-[50px] rounded-xl bg-[#E9DFCF]" />
    </div>
  );
}
