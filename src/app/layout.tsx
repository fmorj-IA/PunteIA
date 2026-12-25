import type { Metadata } from "next";
import { Toaster } from "sonner";
import { I18nProvider } from "@/lib/i18n/context";
import { getServerI18n } from "@/lib/i18n/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return {
    title: t.meta.title,
    description: t.meta.description,
  };
}

const FOUC_COLOR_SCHEME_SCRIPT = `try{var m=document.querySelector('meta[name="color-scheme"]'),v=localStorage.getItem("color-scheme");if(m&&(v==="light"||v==="dark"))m.content=v;}catch(e){}`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale } = await getServerI18n();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: FOUC_COLOR_SCHEME_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <I18nProvider initialLocale={locale}>
          {children}
          <Toaster richColors position="bottom-right" />
        </I18nProvider>
      </body>
    </html>
  );
}
