"use client";

import { ThemeProvider } from "next-themes";
import { FiltersProvider } from "@/lib/filters";
import { DailyProvider } from "@/lib/dailyFilters";
import { TorreProvider } from "@/lib/torreFilters";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      themes={["light", "dark", "corporate"]}
      disableTransitionOnChange
    >
      <FiltersProvider>
        <DailyProvider>
          <TorreProvider>{children}</TorreProvider>
        </DailyProvider>
      </FiltersProvider>
    </ThemeProvider>
  );
}
