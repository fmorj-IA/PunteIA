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
import { Badge } from "@/components/ui/badge";

interface SidebarShellProps {
  demoMode: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/upload", label: "Subir Documentos", icon: UploadCloud },
  { href: "/export", label: "Exportar", icon: FileSpreadsheet },
];

export function SidebarShell({ demoMode, children }: SidebarShellProps) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="w-full border-b border-slate-200 bg-white md:w-64 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                PunteIA
              </span>
              <p className="text-[11px] leading-none text-slate-500">
                Cruce de albaranes y facturas
              </p>
            </div>
          </Link>
        </div>

        <nav className="grid grid-cols-3 gap-1 p-2 md:flex md:flex-col md:p-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            const shortLabel = label === "Subir Documentos" ? "Subir" : label;
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium transition-colors md:justify-start md:gap-2.5 md:px-3 md:text-sm",
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="md:hidden">{shortLabel}</span>
                <span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-slate-200 p-4 md:block">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Entorno
              </span>
              <Badge variant={demoMode ? "warning" : "success"}>
                {demoMode ? "Modo Demo" : "Conectado"}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {demoMode
                ? "Datos de prueba locales listos sin configurar .env."
                : "Supabase y Gemini activos."}
            </p>
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden p-4 md:p-8">{children}</main>
    </div>
  );
}
