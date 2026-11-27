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
      </head>
      <body
        className="antialiased bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        suppressHydrationWarning
      >
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
  try {
    var root = document.documentElement;
    var theme = localStorage.getItem('theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = theme === 'dark' || (!theme && prefersDark);
    root.classList.toggle('dark', isDark);
    if (document.body) document.body.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';

    var hc = localStorage.getItem('app_highContrast');
    if (hc === 'true') {
      root.classList.add('high-contrast');
    }

    var fs = localStorage.getItem('app_fontSize');
    if (fs && /^(14|16|18|20)px$/.test(fs)) {
      root.style.fontSize = fs;
      root.dataset.fontSize = fs;
    }
  } catch(e){}
})();`,
          }}
        />
        <ConfirmProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ConfirmProvider>
      </body>
    </html>
  );
}
