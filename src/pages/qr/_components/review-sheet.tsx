import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Loader2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";
import { useLanguage } from "@/hooks/use-language.ts";
import { qrText } from "@/lib/i18n/qr.ts";
import { publicApi } from "@/lib/public-api.ts";
import type { QrPublicPlatform } from "@/lib/qr-landing.ts";
import { copyText } from "../_lib/clipboard.ts";

// Gives the guest a moment to read the "copied" toast before leaving the page
const REDIRECT_DELAY_MS = 900;

type SheetStatus = "idle" | "submitting" | "redirecting" | "done";

type ReviewSheetProps = {
  platform: QrPublicPlatform;
  gatingEnabled: boolean;
  threshold: number;
  table: string;
  thankYouText: string;
  onClose: () => void;
};

const inputClass =
  "w-full rounded-xl border border-[#E6E4DF] bg-white px-3.5 py-3 text-[15px] text-[#1E1E1E] placeholder:text-[#A3A09A] focus:border-[#B5915B] focus:outline-none focus:ring-2 focus:ring-[#B5915B]/25";

export default function ReviewSheet({
  platform,
  gatingEnabled,
  threshold,
  table,
  thankYouText,
  onClose,
}: ReviewSheetProps) {
  const { lang } = useLanguage();
  const t = qrText[lang];
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<SheetStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const redirectTimer = useRef<number | null>(null);

  const isNegative = gatingEnabled && rating > 0 && rating <= threshold;
  const busy = status === "submitting" || status === "redirecting";

  // Lock page scroll and close on Escape while the sheet is open
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      if (redirectTimer.current !== null) window.clearTimeout(redirectTimer.current);
    };
  }, [onClose]);

  // When the guest comes back from the platform (browser "Back" restores the page from cache,
  // or the maps app returns to the browser), the sheet would stay stuck on "Opening…". Close it.
  useEffect(() => {
    if (status !== "redirecting") return;
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) onClose();
    };
    let wasHidden = false;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") wasHidden = true;
      else if (wasHidden) onClose();
    };
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [status, onClose]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (!rating) {
      setError(t.chooseRating);
      return;
    }
    const text = comment.trim();

    if (isNegative) {
      if (!text) {
        setError(t.tellWhatWrong);
        return;
      }
      setStatus("submitting");
      try {
        await publicApi.submitQrFeedback({
          platform: platform.id,
          rating,
          comment: text,
          contact: contact.trim(),
          table,
        });
        setStatus("done");
      } catch (err) {
        setError(err instanceof Error ? err.message : t.sendFailed);
        setStatus("idle");
      }
      return;
    }

    // Copy first: browsers only allow clipboard writes right after the guest's tap
    const copied = text ? await copyText(text) : false;
    if (!platform.url) {
      setError(t.noPlatformUrl);
      return;
    }
    setStatus("redirecting");
    if (copied) toast.success(t.copiedToast);
    redirectTimer.current = window.setTimeout(
      () => window.location.assign(platform.url),
      copied ? REDIRECT_DELAY_MS : 0
    );
  };

  return (
    <>
      <motion.div
        className="fixed inset-0 z-50 bg-black/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={status === "submitting" ? undefined : onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-review-title"
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92vh] w-full max-w-[440px] overflow-y-auto rounded-t-[28px] bg-white px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#1E1E1E] shadow-2xl"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 320 }}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E6E4DF]" />

        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#F1EFEA] text-[15px] font-semibold">
            {platform.icon}
          </span>
          <h2 id="qr-review-title" className="flex-1 text-[17px] font-semibold">
            {status === "done" ? t.sentTitle : t.reviewTitle(platform.name)}
          </h2>
          {/* Stays clickable while redirecting, so a guest who came back can always close the sheet */}
          <button
            type="button"
            onClick={onClose}
            disabled={status === "submitting"}
            aria-label={t.close}
            className="flex size-9 cursor-pointer items-center justify-center rounded-full text-[#8A8A8A] transition-colors hover:bg-[#F1EFEA] disabled:opacity-40"
          >
            <X className="size-5" />
          </button>
        </div>

        {status === "done" ? (
          <div className="flex flex-col items-center px-2 py-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-[#F4EEE4]">
              <CheckCircle2 className="size-8 text-[#B5915B]" />
            </div>
            <p className="mt-4 text-[15px] leading-relaxed text-[#3A3A3A]">{thankYouText}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full cursor-pointer rounded-xl bg-[#B5915B] py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#A6824D]"
            >
              {t.close}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="pt-5" noValidate>
            <p className="text-center text-sm text-[#7A7A7A]">{t.howWasIt}</p>
            <div className="mt-2 flex justify-center gap-1" role="radiogroup" aria-label={t.ratingAria}>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={t.outOf(value)}
                  onClick={() => {
                    setRating(value);
                    setError(null);
                  }}
                  className="cursor-pointer rounded-lg p-1 transition-transform active:scale-90"
                >
                  <Star
                    strokeWidth={1.5}
                    className={cn(
                      "size-10 transition-colors",
                      value <= rating ? "fill-[#B5915B] text-[#B5915B]" : "text-[#D9D5CC]"
                    )}
                  />
                </button>
              ))}
            </div>
            <p className="mt-1 h-5 text-center text-sm font-medium text-[#8A7350]">
              {rating > 0 ? t.ratingLabels[rating - 1] : ""}
            </p>

            {isNegative && (
              <p className="mt-4 rounded-xl bg-[#F7F3EC] px-4 py-3 text-[13px] leading-relaxed text-[#5E5546]">
                {t.sorry}
              </p>
            )}

            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-medium">
                {t.comment}
                {isNegative && <span className="text-[#C0392B]"> *</span>}
              </span>
              <textarea
                rows={4}
                value={comment}
                maxLength={2000}
                onChange={(e) => setComment(e.target.value)}
                placeholder={isNegative ? t.commentNegativePh : t.commentPositivePh}
                className={cn(inputClass, "resize-none")}
              />
            </label>

            <label className="mt-3 block">
              <span className="mb-1.5 block text-sm font-medium">
                {t.contact} <span className="font-normal text-[#8A8A8A]">{t.optional}</span>
              </span>
              <input
                value={contact}
                maxLength={255}
                onChange={(e) => setContact(e.target.value)}
                placeholder={t.contactPh}
                autoComplete="tel"
                className={inputClass}
              />
            </label>

            {error && (
              <p role="alert" className="mt-3 text-sm text-[#C0392B]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || rating === 0}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#B5915B] py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#A6824D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {isNegative
                ? status === "submitting"
                  ? t.sending
                  : t.sendToManager
                : status === "redirecting"
                  ? t.redirecting
                  : t.goTo(platform.name)}
            </button>
            {!isNegative && rating > 0 && (
              <p className="mt-2 text-center text-xs text-[#8A8A8A]">{t.copyHint}</p>
            )}
          </form>
        )}
      </motion.div>
    </>
  );
}
