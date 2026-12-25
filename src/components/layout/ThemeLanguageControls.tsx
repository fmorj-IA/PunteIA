"use client";

import * as React from "react";
import { Languages, Monitor, Moon, Sun } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

type ThemeChoice = "system" | "light" | "dark";

function readStoredTheme(): ThemeChoice {
  if (typeof window === "undefined") return "system";
  try {
    const val = localStorage.getItem("color-scheme");
    if (val === "light" || val === "dark") return val;
  } catch {
    // Ignore blocked storage
  }
  return "system";
}

function applyThemeChoice(choice: ThemeChoice) {
  const value = choice === "system" ? "light dark" : choice;
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="color-scheme"]')
    .forEach((m) => {
      m.content = value;
    });
  try {
    if (choice === "system") {
      localStorage.removeItem("color-scheme");
    } else {
      localStorage.setItem("color-scheme", choice);
    }
  } catch {
    // Ignore blocked storage
  }
}

export function ThemeLanguageControls({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const [theme, setTheme] = React.useState<ThemeChoice>("system");

  React.useEffect(() => {
    setTheme(readStoredTheme());
    const onStorage = (e: StorageEvent) => {
      if (e.key === "color-scheme") {
        const next = readStoredTheme();
        setTheme(next);
        const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
        if (meta) meta.content = next === "system" ? "light dark" : next;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function selectTheme(choice: ThemeChoice) {
    setTheme(choice);
    applyThemeChoice(choice);
  }

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setLocale(locale === "es" ? "en" : "es")}
          aria-label={t.nav.language}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          <Languages className="h-3.5 w-3.5" />
          <span>{locale.toUpperCase()}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            selectTheme(theme === "dark" ? "light" : "dark")
          }
          aria-label={t.nav.theme}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.nav.language}
        </span>
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(["es", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLocale(code)}
              className={cn(
                "rounded-md py-1 text-xs font-semibold transition-colors cursor-pointer",
                locale === code
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              )}
            >
              {code === "es" ? "Español" : "English"}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.nav.theme}
        </span>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {([
            { id: "system", label: t.nav.themeSystem, Icon: Monitor },
            { id: "light", label: t.nav.themeLight, Icon: Sun },
            { id: "dark", label: t.nav.themeDark, Icon: Moon },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectTheme(id)}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                theme === id
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              )}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
