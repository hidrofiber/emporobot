import type { DeviceType } from "./constants";

/**
 * User-Agent zuerst, Viewport als Rückfall.
 * Unter 768 px mobil, unter 1024 px Tablet, sonst Desktop.
 */
export function deviceType(userAgent: string, viewportWidth: number | null): DeviceType {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|kindle/.test(ua) || (/android/.test(ua) && !/mobile/.test(ua))) {
    return "tablet";
  }
  if (/mobi|iphone|ipod|blackberry|iemobile|opera mini/.test(ua)) return "mobile";
  if (viewportWidth != null && Number.isFinite(viewportWidth)) {
    if (viewportWidth < 768) return "mobile";
    if (viewportWidth < 1024) return "tablet";
    return "desktop";
  }
  if (/windows nt|macintosh|mac os x|cros|x11|linux/.test(ua)) return "desktop";
  return "unknown";
}
