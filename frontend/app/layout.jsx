import "./globals.css";
import { ConfirmProvider } from "@/components/providers/ConfirmProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { AuthProvider } from "@/src/context/AuthContext";
import { appConfig } from "@/src/config/app.config";

export const metadata = {
  title: `${appConfig.fullName} · SENA`,
  description:
    "Piloto de la plataforma Clio para la gestión de guías de aprendizaje (páginas pedagógicas) del Servicio Nacional de Aprendizaje — SENA",
  icons: {
    icon: appConfig.brand.favicon,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="icon" href={appConfig.brand.favicon} />
        <link
          rel="preload"
          href="/fonts/inter-variable.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* El script debe bloquear el primer pintado para evitar FOUC/FART. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme-init.js" />
      </head>
      <body
        className="antialiased bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        suppressHydrationWarning
      >
        <ConfirmProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ConfirmProvider>
      </body>
    </html>
  );
}
