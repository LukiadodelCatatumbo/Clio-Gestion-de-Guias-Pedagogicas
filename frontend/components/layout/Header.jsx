"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  PanelLeft,
  Moon,
  Sun,
  User,
  LogOut,
} from "lucide-react";
import { appConfig } from "@/src/config/app.config";
import { GlobalSearchBar } from "./GlobalSearchBar";
import { useAuth } from "@/src/context/AuthContext";
import { useConfirm } from "@/components/providers/ConfirmProvider";

const THEME_STORAGE_KEY = "theme";

function subscribeTheme(onStoreChange) {
  if (typeof window === "undefined") return () => {};
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  window.addEventListener("storage", onStoreChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStoreChange);
  };
}

function getThemeSnapshot() {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot() {
  return false;
}

const subscribeClient = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

export function Header({ onToggleSidebar, isSearchOpen, onOpenSearch, onCloseSearch }) {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const mounted = useSyncExternalStore(
    subscribeClient,
    getClientMounted,
    getServerMounted
  );

  const [profileOpen, setProfileOpen] = useState(false);
  const actionsRef = useRef(null);
  const { sesion, rolLabel, cerrarSesion } = useAuth();
  const { confirm } = useConfirm();
  const router = useRouter();

  useEffect(() => {
    const onDocClick = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    document.body?.classList.toggle("dark", next);
    document.documentElement.style.colorScheme = next ? "dark" : "light";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Ignorar restricciones de storage
    }
  }, []);

  // Perfil real de la sesión (AuthContext); el defaultUser solo cubre el caso
  // sin sesión (p. ej. render previo al login).
  const iniciales = (sesion?.nombre || appConfig.defaultUser.name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join("");
  const user = {
    name: sesion?.nombre || appConfig.defaultUser.name,
    email: sesion?.usuario ? `${sesion.usuario}@sena.edu.co` : appConfig.defaultUser.email,
    role: rolLabel || appConfig.defaultUser.role,
    initials: iniciales || "US",
  };

  // El botón pide confirmación con el diálogo normativo (ADR-0001) y usa el
  // mismo mensaje del front original.
  const solicitarCierreSesion = useCallback(async () => {
    setProfileOpen(false);
    const ok = await confirm({
      title: "Cerrar sesión",
      description:
        "¿Seguro que deseas salir? Tendrás que ingresar de nuevo para gestionar las guías.",
      confirmText: "Cerrar sesión",
    });
    if (!ok) return;
    cerrarSesion();
    router.replace(appConfig.routes.login);
  }, [confirm, cerrarSesion, router]);

  const showDark = mounted && isDark;

  return (
    <header className="sticky top-0 z-40 h-20 w-full flex items-center justify-between px-2 sm:px-3 lg:px-4 bg-gradient-to-r from-[#39A900] to-lime-600 text-white shadow-md transition-shadow duration-300 motion-reduce:transition-none">
      {/* Lado Izquierdo: disparador del menú lateral en la esquina + marca Olimpo + logo SENA */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 shrink-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Mostrar u ocultar el menú lateral"
            className="flex items-center justify-center min-w-[44px] min-h-[44px] md:size-10 shrink-0 rounded-xl text-white hover:bg-white/15 active:scale-95 transition-[background-color,transform] duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <PanelLeft className="size-5" aria-hidden="true" />
          </button>

          <Link
            href={appConfig.routes?.home || "/dashboard"}
            className="flex items-center gap-2.5 min-h-[44px] select-none group shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl"
          >
            <div className="rounded-xl bg-white ring-1 ring-white/40 p-1.5 shrink-0 shadow-sm flex items-center justify-center transition-transform duration-200 motion-reduce:transition-none group-hover:scale-105">
              <span
                role="img"
                aria-label={`Logo ${appConfig.shortName || "OLIMPO"}`}
                className="pointer-events-none block size-8 bg-[#39A900]"
                style={{
                  WebkitMaskImage: `url(${appConfig.brand?.logoBlack || "/img/logo-black.png"})`,
                  WebkitMaskRepeat: "no-repeat",
                  WebkitMaskPosition: "center",
                  WebkitMaskSize: "contain",
                  maskImage: `url(${appConfig.brand?.logoBlack || "/img/logo-black.png"})`,
                  maskRepeat: "no-repeat",
                  maskPosition: "center",
                  maskSize: "contain",
                }}
              />
            </div>

            <div className="hidden sm:block whitespace-nowrap">
              <span className="block text-xl font-extrabold tracking-tight text-white leading-tight">
                {appConfig.shortName || "OLIMPO"}
              </span>
              <span className="block text-[0.6875rem] font-bold text-white/90 leading-tight">
                {appConfig.tagline || "Descubre tu grandeza."}
              </span>
            </div>
          </Link>
        </div>

        <Link
          href={appConfig.routes?.home || "/dashboard"}
          className="hidden sm:flex items-center group shrink-0 min-h-[44px]"
          aria-label="Inicio SENA"
        >
          <Image
            src={appConfig.brand?.logoSena || "/img/LogoSena.png"}
            alt="Logo SENA"
            width={56}
            height={56}
            unoptimized
            className="size-14 object-contain brightness-0 invert drop-shadow-sm group-hover:scale-105 transition-transform duration-200 motion-reduce:transition-none"
            priority
          />
        </Link>
      </div>

      {/* Centro: Motor de Búsqueda Global Multicategoría Dinámica (Command Palette / Spotlight) */}
      <div className="flex-1 min-w-0 max-w-2xl mx-1.5 sm:mx-6 flex justify-center">
        <GlobalSearchBar
          isOpen={isSearchOpen}
          onClose={onCloseSearch || onOpenSearch}
        />
      </div>

      {/* Lado Derecho: Switch Tema (Sol/Luna blanco) + Icono de Usuario */}
      <div ref={actionsRef} className="relative flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Botón de Modo Oscuro / Claro con icono blanco reactivo al DOM */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-pressed={showDark}
          title={showDark ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
          aria-label={showDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          className="flex items-center justify-center min-w-[44px] min-h-[44px] md:size-10 rounded-xl text-white hover:bg-white/15 active:scale-95 transition-[background-color,transform] duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          {showDark ? (
            <Sun className="size-5 text-white transition-transform duration-200 motion-reduce:transition-none" aria-hidden="true" />
          ) : (
            <Moon className="size-5 text-white transition-transform duration-200 motion-reduce:transition-none" aria-hidden="true" />
          )}
        </button>

        {/* Avatar Circular + Popover de Perfil */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            title="Mi Cuenta"
            aria-label="Menú de perfil de usuario"
            aria-expanded={profileOpen}
            className="flex items-center justify-center min-w-[44px] min-h-[44px] md:size-10 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 text-white shadow-xs hover:scale-105 active:scale-95 transition-[background-color,transform] duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <User className="size-5 text-white" aria-hidden="true" />
          </button>

          {profileOpen && (
            <div
              role="menu"
              aria-label="Opciones de cuenta"
              className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xl p-2 z-50 animate-scale-in motion-reduce:animate-none"
            >
              <div className="p-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-full bg-[#39A900]/15 text-[#2D8600] dark:text-emerald-300 font-bold flex items-center justify-center text-xs border border-[#39A900]/30 shadow-xs shrink-0">
                    {user.initials}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                      {user.name}
                    </p>
                    <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 leading-tight truncate">
                      {user.email}
                    </p>
                    <span className="inline-block mt-1 text-[0.625rem] font-bold text-[#2D8600] dark:text-emerald-300 bg-[#39A900]/10 px-2 py-0.5 rounded-full border border-[#39A900]/25 w-fit">
                      {user.role}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-1.5 space-y-1">
                <Link
                  href={appConfig.routes?.home || "/dashboard"}
                  role="menuitem"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] md:min-h-0 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors motion-reduce:transition-none"
                >
                  <User className="size-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span>Ir al panel</span>
                </Link>
                <div className="h-px bg-slate-100 dark:bg-slate-700/80 my-1" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={solicitarCierreSesion}
                  className="flex items-center gap-2.5 w-full px-3 py-2.5 min-h-[44px] md:min-h-0 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors motion-reduce:transition-none cursor-pointer"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span>Cerrar Sesión</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
