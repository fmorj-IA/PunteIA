import { SidebarShell } from "@/components/layout/SidebarShell";
import { isGeminiConfigured } from "@/lib/supabase/client";

export default function AppGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const aiConfigured = isGeminiConfigured();
  return (
    <SidebarShell aiConfigured={aiConfigured} persistenceConnected={false}>
      {children}
    </SidebarShell>
  );
}
