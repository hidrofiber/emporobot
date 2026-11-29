/**
 * Emporobot Tailwind theme extension – Neon-Lime Lab v1 (dunkel + hell) (gleiche Keys wie v0.2, ergänzt)
 *
 * All values point at CSS variables from tokens.css.
 * Load tokens.css (and fonts.css, or next/font/local) globally in the app.
 *
 * Tailwind v3 — in tailwind.config.js / tailwind.config.ts:
 *   const emporobot = require("./design/tailwind-theme.js");
 *   module.exports = { theme: { extend: emporobot.theme.extend } };
 *
 * Tailwind v4 — map the same variable names in @theme, or import this
 * object if the project still uses a JS config alongside v4.
 *
 * corner-shape (Fasen) hat kein Tailwind-Utility: in globals.css z. B.
 *   .shape-card { border-radius: var(--shape-radius-card); corner-shape: var(--shape-corner);
 *                 corner-top-left-shape: var(--shape-corner-pin1); }
 *
 * This file is a theme contract, not application code.
 */

const emporobot = {
  theme: {
    extend: {
      colors: {
        bg: {
          base: "var(--color-bg-base)",
          subtle: "var(--color-bg-subtle)",
          elevated: "var(--color-bg-elevated)",
          raised: "var(--color-bg-raised)",
          overlay: "var(--color-bg-overlay)",
          glass: "var(--color-bg-glass)",
          input: "var(--color-bg-input)",
          badge: "var(--color-bg-badge)",
        },
        ink: {
          DEFAULT: "var(--color-text-primary)",
          secondary: "var(--color-text-secondary)",
          tertiary: "var(--color-text-tertiary)",
          inverse: "var(--color-text-inverse)",
        },
        accent: {
          DEFAULT: "var(--color-accent)",
          hover: "var(--color-accent-hover)",
          active: "var(--color-accent-active)",
          glow: "var(--color-accent-glow)",
          muted: "var(--color-accent-muted)",
          ink: "var(--color-accent-ink)",
          text: "var(--color-accent-text)",
        },
        sand: {
          DEFAULT: "var(--color-sand)",
          hover: "var(--color-sand-hover)",
          muted: "var(--color-sand-muted)",
          ink: "var(--color-sand-ink)",
        },
        line: {
          subtle: "var(--color-border-subtle)",
          DEFAULT: "var(--color-border-default)",
          strong: "var(--color-border-strong)",
        },
        focus: "var(--color-focus)",
        solid: {
          DEFAULT: "var(--color-solid)",
          ink: "var(--color-solid-ink)",
        },
        img: {
          bg1: "var(--img-bg1)",
          bg2: "var(--img-bg2)",
          body1: "var(--img-body1)",
          body2: "var(--img-body2)",
          rim: "var(--img-rim)",
        },
        cond: {
          1: "var(--color-cond-1)", "1-bg": "var(--color-cond-1-bg)",
          2: "var(--color-cond-2)", "2-bg": "var(--color-cond-2-bg)",
          3: "var(--color-cond-3)", "3-bg": "var(--color-cond-3-bg)",
          4: "var(--color-cond-4)", "4-bg": "var(--color-cond-4-bg)",
          5: "var(--color-cond-5)", "5-bg": "var(--color-cond-5-bg)",
        },
        success: {
          DEFAULT: "var(--color-success)",
          ink: "var(--color-success-ink)",
        },
        warning: {
          DEFAULT: "var(--color-warning)",
          ink: "var(--color-warning-ink)",
        },
        danger: {
          DEFAULT: "var(--color-danger)",
          ink: "var(--color-danger-ink)",
        },
      },
      fontFamily: {
        display: "var(--font-display)",
        sans: "var(--font-body)",
        mono: "var(--font-mono)",
        price: "var(--font-price)",
      },
      fontSize: {
        xs: "var(--text-xs)",
        sm: "var(--text-sm)",
        md: "var(--text-md)",
        lg: "var(--text-lg)",
        xl: "var(--text-xl)",
        "2xl": "var(--text-2xl)",
        "3xl": "var(--text-3xl)",
        "4xl": "var(--text-4xl)",
        "5xl": "var(--text-5xl)",
        "6xl": "var(--text-6xl)",
      },
      lineHeight: {
        none: "var(--leading-none)",
        tight: "var(--leading-tight)",
        snug: "var(--leading-snug)",
        body: "var(--leading-body)",
      },
      letterSpacing: {
        tight: "var(--tracking-tight)",
        display: "var(--tracking-display)",
        normal: "var(--tracking-normal)",
        wide: "var(--tracking-wide)",
        overline: "var(--tracking-overline)",
      },
      spacing: {
        1: "var(--space-1)",
        2: "var(--space-2)",
        3: "var(--space-3)",
        4: "var(--space-4)",
        5: "var(--space-5)",
        6: "var(--space-6)",
        8: "var(--space-8)",
        10: "var(--space-10)",
        12: "var(--space-12)",
        16: "var(--space-16)",
        20: "var(--space-20)",
        24: "var(--space-24)",
        32: "var(--space-32)",
        header: "var(--header-height)",
      },
      maxWidth: {
        content: "var(--width-content)",
        narrow: "var(--width-narrow)",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        full: "var(--radius-full)",
        card: "var(--shape-radius-card)",
        ctrl: "var(--shape-radius-ctrl)",
        badge: "var(--shape-radius-badge)",
        search: "var(--shape-radius-search)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        focus: "var(--shadow-focus)",
        glow: "var(--shadow-glow)",
      },
      transitionDuration: {
        fast: "var(--duration-fast)",
        DEFAULT: "var(--duration-default)",
        slow: "var(--duration-slow)",
      },
      transitionTimingFunction: {
        out: "var(--ease-out)",
        inout: "var(--ease-in-out)",
      },
      screens: {
        sm: "640px",
        md: "768px",
        lg: "1024px",
        xl: "1280px",
        "2xl": "1440px",
      },
    },
  },
};

module.exports = emporobot;
