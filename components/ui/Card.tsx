import type { ReactNode } from "react";

export function Card({
  title,
  subtitle,
  right,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card ${className}`}
    >
      {(title || right) && (
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-2.5">
          <div className="min-w-0">
            {title && (
              <h2 className="truncate font-display text-[0.8rem] font-semibold uppercase tracking-[0.14em] text-text">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="truncate text-[0.7rem] text-muted">{subtitle}</p>
            )}
          </div>
          {right}
        </header>
      )}
      <div className={`min-h-0 flex-1 p-3 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
