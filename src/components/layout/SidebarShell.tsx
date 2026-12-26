"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileSpreadsheet,
  LayoutDashboard,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";
import { Badge } from "@/components/ui/badge";
import { ThemeLanguageControls } from "@/components/layout/ThemeLanguageControls";

interface SidebarShellProps {
  aiConfigured: boolean;
  persistenceConnected: boolean;
  children: React.ReactNode;
}

export function SidebarShell({
  aiConfigured,
  persistenceConnected,
  children,
}: SidebarShellProps) {
  const pathname = usePathname();
  const { t } = useI18n();

  const navItems = [
    { href: "/dashboard", label: t.nav.dashboard, short: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/upload", label: t.nav.upload, short: t.nav.uploadShort, icon: UploadCloud },
    { href: "/export", label: t.nav.export, short: t.nav.export, icon: FileSpreadsheet },
  ];

  const envBadge =
    persistenceConnected && aiConfigured
      ? { variant: "success" as const, label: t.nav.connected, hint: t.nav.connectedHint }
      : aiConfigured
      ? { variant: "warning" as const, label: t.nav.aiInMemory, hint: t.nav.aiInMemoryHint }
      : { variant: "warning" as const, label: t.nav.demoMode, hint: t.nav.demoHint };

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 md:w-64 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800 md:px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                PunteIA
              </span>
              <p className="text-[11px] leading-none text-slate-500 dark:text-slate-400">
                {t.nav.tagline}
              </p>
            </div>
          </Link>
          <div className="md:hidden">
            <ThemeLanguageControls compact />
          </div>
        </div>

        <nav className="grid grid-cols-3 gap-1 p-2 md:flex md:flex-1 md:flex-col md:p-3">
          {navItems.map(({ href, label, short, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium transition-colors md:justify-start md:gap-2.5 md:px-3 md:text-sm",
                  active
                    ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 dark:font-semibold"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="md:hidden">{short}</span>
                <span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden space-y-4 border-t border-slate-200 p-4 dark:border-slate-800 md:block">
          <ThemeLanguageControls />

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.nav.environment}
              </span>
              <Badge variant={envBadge.variant}>{envBadge.label}</Badge>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {envBadge.hint}
            </p>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden p-4 md:p-8">{children}</main>
    </div>
  );
}
