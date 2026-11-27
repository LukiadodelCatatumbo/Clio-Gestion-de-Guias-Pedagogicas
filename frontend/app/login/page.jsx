"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { ActionButton } from "@/components/common/ActionButton";
import { StandardInput } from "@/components/common/StandardInput";
import { appConfig } from "@/src/config/app.config";
import { useAuth } from "@/src/context/AuthContext";

/**
 * Login institucional: fondo fotográfico del SENA con velo verde, cuentas de
 * demostración publicadas por GET /api/config (clave compartida demo) y
 * sesión Bearer guardada en localStorage por AuthContext.
 */
export default function LoginPage() {
  const { login, sesion, config } = useAuth();
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [mostrarClave, setMostrarClave] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Ya autenticado: directo al panel.
  useEffect(() => {
    if (sesion) router.replace(appConfig.routes.home);
  }, [sesion, router]);

  const enviar = async (e) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      await login(usuario, clave);
      router.replace(appConfig.routes.home);
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  if (sesion) return null;

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 bg-[#2d8500]"
      style={{
        backgroundImage:
          "linear-gradient(135deg, rgba(45, 133, 0, 0.86), rgba(30, 33, 38, 0.93) 70%), url('/img/sena-fondo-login.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      <section
        aria-label="Inicio de sesión"
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-8 flex flex-col items-stretch gap-4"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="rounded-xl bg-white ring-1 ring-slate-200 p-2 shadow-sm">
            <Image
              src={appConfig.brand.logoGreen}
              alt="Logo SENA"
              width={56}
              height={56}
              unoptimized
              className="size-14 object-contain"
              priority
            />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {appConfig.fullName}
          </h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {appConfig.entity}
          </p>
        </div>

        <form
          onSubmit={enviar}
          className="flex flex-col gap-4"
          aria-label="Formulario de inicio de sesión"
        >
          <StandardInput
            label="Usuario"
            required
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
          />
          <div className="relative">
            <StandardInput
              label="Contraseña"
              required
              type={mostrarClave ? "text" : "password"}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              autoComplete="current-password"
              className="[&_input]:pr-11"
            />
            <button
              type="button"
              onClick={() => setMostrarClave(!mostrarClave)}
              aria-label={mostrarClave ? "Ocultar contraseña" : "Mostrar contraseña"}
              title={mostrarClave ? "Ocultar contraseña" : "Mostrar contraseña"}
              className="absolute right-1 bottom-1 inline-flex items-center justify-center min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:size-9 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39A900] cursor-pointer"
            >
              {mostrarClave ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <ActionButton type="submit" loading={enviando} disabled={enviando}>
            {enviando ? "Ingresando…" : "Ingresar"}
          </ActionButton>
        </form>

        {config.demo?.cuentas?.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 p-3.5">
            <strong className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Cuentas de demostración
            </strong>
            {config.demo.clave && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {" "}
                (contraseña: <code className="font-mono">{config.demo.clave}</code>)
              </span>
            )}
            <ul className="mt-2 space-y-1">
              {config.demo.cuentas.map((c) => (
                <li
                  key={c.usuario}
                  className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <code className="font-mono font-bold text-[#2D8600] dark:text-emerald-300">
                    {c.usuario}
                  </code>
                  <span aria-hidden="true">—</span>
                  <span>{config.roles?.[c.rol] || c.rol}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
