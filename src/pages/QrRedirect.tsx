import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import PageMeta from "@/components/page-meta.tsx";
import { useLanguage } from "@/hooks/use-language.ts";
import { qrText } from "@/lib/i18n/qr.ts";

// Use CDN worker — avoids build-time bundling issues on Android Chrome
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

const PDF_URL = "https://mado.uz/uploads/menu.pdf?v=3";

// Cap the device pixel ratio we render at so very high-DPI phones (3x, 4x)
// don't produce enormous canvases that slow down rendering.
const MAX_DEVICE_SCALE = 3;

export default function QrRedirect() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [rendered, setRendered] = useState(0);
  const { lang } = useLanguage();
  const t = qrText[lang];

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({
          url: PDF_URL,
          cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/cmaps/`,
          cMapPacked: true,
          enableXfa: false,
        });

        const pdf = await loadingTask.promise;
        if (cancelled) return;

        setTotal(pdf.numPages);
        setLoading(false);

        // Render at the device's actual pixel density so pages stay sharp on
        // Retina/high-DPI screens, capped to avoid excessive canvas sizes.
        const devicePixelScale = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_SCALE);

        for (let i = 1; i <= pdf.numPages; i++) {
          if (cancelled) break;

          const page = await pdf.getPage(i);
          const displayScale = Math.min(window.innerWidth / page.getViewport({ scale: 1 }).width, 2);
          const renderScale = displayScale * devicePixelScale;
          const viewport = page.getViewport({ scale: renderScale });

          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          // Canvas buffer is rendered at full device resolution...
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          // ...but displayed at the intended CSS size, so it looks sharp
          // instead of blurry/upscaled.
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.style.display = "block";
          canvas.style.marginBottom = "4px";
          canvas.style.backgroundColor = "#fff";

          await page.render({ canvasContext: ctx, viewport }).promise;

          if (!cancelled && containerRef.current) {
            containerRef.current.appendChild(canvas);
            setRendered(i);
          }
        }
      } catch (e) {
        console.error("PDF load error", e);
        if (!cancelled) setError(String(e));
      }
    };

    run();
    return () => { cancelled = true; };
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white p-6 text-center">
        <PageMeta slug="qr" lang={lang} />
        <p className="text-gray-600 text-sm">{t.menuError}</p>
        <a
          href={PDF_URL}
          target="_blank"
          rel="noreferrer"
          className="px-5 py-2.5 bg-black text-white rounded-xl text-sm font-medium"
        >
          {t.openPdf}
        </a>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Reads meta_title / meta_description from the "qr" page in admin */}
      <PageMeta slug="qr" lang={lang} />

      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <span className="font-semibold text-gray-800 text-sm">{t.menuTitle}</span>
        <div className="flex items-center gap-3">
          {!loading && total > 0 && (
            <span className="text-xs text-gray-400">{rendered} / {total} {t.pages}</span>
          )}
          <a
            href={PDF_URL}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-gray-500 underline"
          >
            {t.download}
          </a>
        </div>
      </div>

      {/* Loading spinner */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="text-center space-y-3">
            <div className="w-8 h-8 border-2 border-gray-300 border-t-black rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-500">{t.menuLoading}</p>
          </div>
        </div>
      )}

      {/* Canvas pages */}
      <div ref={containerRef} className="max-w-2xl mx-auto" />
    </div>
  );
}
