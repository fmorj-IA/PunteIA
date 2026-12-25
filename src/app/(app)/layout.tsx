import { SidebarShell } from "@/components/layout/SidebarShell";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/supabase/client";

export default function AppGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const demoMode = !isSupabaseConfigured() || !isGeminiConfigured();
  return <SidebarShell demoMode={demoMode}>{children}</SidebarShell>;
}
