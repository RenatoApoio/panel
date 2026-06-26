import type { Config } from "tailwindcss";

/**
 * Semantic colors are driven by CSS variables (RGB triplets) defined per theme
 * in app/globals.css. This lets the light / dark / corporate themes swap the
 * entire palette by switching a class on <html> (handled by next-themes).
 */
const withVar = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: withVar("--c-bg"),
        surface: withVar("--c-surface"),
        "surface-2": withVar("--c-surface-2"),
        border: withVar("--c-border"),
        text: withVar("--c-text"),
        muted: withVar("--c-muted"),
        primary: withVar("--c-primary"),
        "primary-fg": withVar("--c-primary-fg"),
        accent: withVar("--c-accent"),
        success: withVar("--c-success"),
        warning: withVar("--c-warning"),
        danger: withVar("--c-danger"),
      },
      fontFamily: {
        display: ["var(--font-display)", "ui-sans-serif", "system-ui"],
        sans: ["var(--font-body)", "ui-sans-serif", "system-ui"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
      boxShadow: {
        card: "0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px -12px rgb(0 0 0 / 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
