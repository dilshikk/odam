import { QR_MENU_PATH } from "@/lib/qr-landing.ts";

export type MenuLink = { kind: "internal"; to: string } | { kind: "external"; href: string };

/**
 * Builds the "Посмотреть меню" target and carries over every GET param from the QR link
 * (e.g. `?table=5`). Params already present in the configured URL win.
 */
export function buildMenuLink(rawUrl: string, current: URLSearchParams): MenuLink {
  let url: URL;
  try {
    url = new URL(rawUrl || QR_MENU_PATH, window.location.origin);
  } catch {
    url = new URL(QR_MENU_PATH, window.location.origin);
  }

  const configuredKeys = new Set(url.searchParams.keys());
  current.forEach((value, key) => {
    if (!configuredKeys.has(key)) url.searchParams.append(key, value);
  });

  if (url.origin === window.location.origin) {
    return { kind: "internal", to: `${url.pathname}${url.search}${url.hash}` };
  }
  return { kind: "external", href: url.toString() };
}
