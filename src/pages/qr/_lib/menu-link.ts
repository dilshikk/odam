import { QR_MENU_PATH } from "@/lib/qr-landing.ts";

export type MenuLink = { kind: "internal"; to: string } | { kind: "external"; href: string };

/** /qr/menu is served by the separate menu app (nginx proxy), not by this SPA. */
function isMenuApp(pathname: string): boolean {
  return pathname === QR_MENU_PATH || pathname.startsWith(`${QR_MENU_PATH}/`);
}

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

  // The menu app needs a full page load: a router link would stay inside this SPA
  if (url.origin === window.location.origin && !isMenuApp(url.pathname)) {
    return { kind: "internal", to: `${url.pathname}${url.search}${url.hash}` };
  }
  return { kind: "external", href: url.toString() };
}
