"use client";

import { useLayoutEffect } from "react";
import { applyThemeChoice, readThemeChoice } from "@/lib/theme";

export function ThemeSync() {
  useLayoutEffect(() => {
    const sync = () => applyThemeChoice(readThemeChoice());
    sync();
    const media = window.matchMedia("(prefers-color-scheme: light)");
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return null;
}
