import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "PunteIA | Cruza albaranes y facturas con IA en segundos",
  description:
    "Automatiza el punteo de albaranes y facturas de proveedores con IA. Detecta diferencias de precios, cantidades y duplicados sin picar datos a mano.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
