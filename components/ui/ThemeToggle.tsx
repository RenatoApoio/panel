"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

const THEMES = [
  {
    id: "light",
    label: "Claro",
    icon: (
      <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M15.8 4.2l-1.4 1.4M5.6 14.4l-1.4 1.4M10 6.5A3.5 3.5 0 1 0 10 13.5 3.5 3.5 0 0 0 10 6.5z" />
    ),
  },
  {
    id: "dark",
    label: "Escuro",
    icon: <path d="M16 11.5A6.5 6.5 0 1 1 8.5 4a5 5 0 0 0 7.5 7.5z" />,
  },
  {
    id: "corporate",
    label: "SkyTel",
    icon: (
      <path d="M10 2.5l2.2 4.5 5 .7-3.6 3.5.85 4.95L10 13.9l-4.45 2.35.86-4.95L2.8 7.7l5-.7L10 2.5z" />
    ),
  },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="flex items-center gap-1 rounded-full border border-border bg-surface-2 p-1">
      {THEMES.map((t) => {
        const active = mounted && theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-label={`Tema ${t.label}`}
            title={t.label}
            onClick={() => setTheme(t.id)}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
              active
                ? "bg-primary text-primary-fg shadow-sm"
                : "text-muted hover:text-text"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {t.icon}
            </svg>
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
