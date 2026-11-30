"use client";

/**
 * ============================================================================
 * CAPA DE SESIÓN: AuthContext (cliente)
 * ============================================================================
 * Porta la sesión del App.jsx original sin cambiar el contrato:
 * - La sesión vive en localStorage con la clave "sesion" (token, usuario,
 *   nombre, rol) y viaja como Bearer en cada petición.
 * - Al montar, si hay token se refrescan los permisos desde GET /api/me
 *   (matriz del backend, fuente de verdad); 401 descarta la sesión sin preguntar.
 * - POST /api/logout al cerrar sesión + limpieza del storage.
 * - Config compartida (estados, roles, momentos, cuentas demo) y catálogo de
 *   temas: una sola carga al montar; el backend es la única fuente de verdad.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  cerrarSesionRemota,
  iniciarSesion,
  obtenerConfig,
  obtenerTemas,
  quienSoy,
} from "@/src/services/api";
import { navigationConfig } from "@/src/config/navigation";

const SESION_KEY = "sesion";

// Estado inicial mientras llega GET /api/config. La pista de cuentas de
// demostración se muestra desde el primer render (el backend las siembra con
// estas mismas 10 cuentas y la clave compartida); la configuración real del
// backend la reemplaza al cargar.
const CONFIG_VACIA = {
  estados: {},
  roles: {},
  momentos: [],
  accionesAuditoria: {},
  accionesSesion: {},
  demo: {
    clave: "sena2026",
    cuentas: [
      { usuario: "superadmin", rol: "superadmin" },
      { usuario: "coordinador", rol: "coordinador" },
      { usuario: "cmendoza", rol: "instructor" },
      { usuario: "arestrepo", rol: "instructor" },
      { usuario: "jpalacios", rol: "instructor" },
      { usuario: "lgomez", rol: "instructor" },
      { usuario: "mtorres", rol: "instructor" },
      { usuario: "dramirez", rol: "instructor" },
      { usuario: "cruiz", rol: "instructor" },
      { usuario: "svaldes", rol: "instructor" },
    ],
  },
};

function leerSesionGuardada() {
  try {
    return JSON.parse(localStorage.getItem(SESION_KEY)) || null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // El primer render debe ser igual en servidor y navegador. La sesión se
  // recupera después de montar para evitar diferencias de hidratación por
  // leer localStorage durante el render inicial.
  const [sesion, setSesion] = useState(null);
  const [sesionCargada, setSesionCargada] = useState(false);
  const [config, setConfig] = useState(CONFIG_VACIA);
  const [catalogo, setCatalogo] = useState({ programas: [], temas: {} });
  const [verificando, setVerificando] = useState(false);

  // cerrarSesion se mantiene estable: lee el token por ref para no depender
  // de sesion (que cambia cuando se refrescan los permisos).
  const sesionRef = useRef(null);
  useEffect(() => {
    sesionRef.current = sesion;
  }, [sesion]);

  useEffect(() => {
    const guardada = leerSesionGuardada();
    if (guardada) {
      navigationConfig.setPermisos(guardada.permisos ?? {});
      sesionRef.current = guardada;
      setSesion(guardada);
    }
    setSesionCargada(true);
  }, []);

  const cerrarSesion = useCallback(() => {
    const token = sesionRef.current?.token;
    if (token) cerrarSesionRemota(token).catch(() => {});
    try {
      localStorage.removeItem(SESION_KEY);
    } catch {
      // Ignorar restricciones de storage
    }
    sesionRef.current = null;
    navigationConfig.setPermisos({});
    setSesion(null);
  }, []);

  // Si la sesión guardada ya no es válida en el servidor, se descarta;
  // mientras tanto se refrescan los permisos desde la matriz del backend.
  useEffect(() => {
    const token = sesion?.token;
    if (!token) return;
    let vigente = true;
    setVerificando(true);
    quienSoy(token)
      .then((u) => {
        if (!vigente) return;
        navigationConfig.setPermisos(u.permisos ?? {});
        setSesion((s) => (s && s.token === token ? { ...s, ...u } : s));
      })
      .catch((err) => {
        if (vigente && err.status === 401) cerrarSesion();
      })
      .finally(() => {
        if (vigente) setVerificando(false);
      });
    return () => {
      vigente = false;
    };
  }, [sesion?.token, cerrarSesion]);

  // Catálogos y configuración compartida: una sola carga al montar (rutas
  // públicas del backend; sirven al login y a todo el shell).
  useEffect(() => {
    let vigente = true;
    obtenerTemas()
      .then((data) => vigente && setCatalogo(data))
      .catch(() => {});
    obtenerConfig()
      .then((data) => vigente && setConfig(data))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  const login = useCallback(async (usuario, clave) => {
    const data = await iniciarSesion(usuario, clave);
    try {
      localStorage.setItem(SESION_KEY, JSON.stringify(data));
    } catch {
      // Ignorar restricciones de storage
    }
    sesionRef.current = data;
    navigationConfig.setPermisos(data.permisos ?? {});
    setSesion(data);
    return data;
  }, []);

  const permisos = useMemo(() => sesion?.permisos ?? {}, [sesion]);

  const rolLabel = useMemo(
    () => (sesion ? config.roles?.[sesion.rol] || sesion.rol : null),
    [sesion, config.roles],
  );

  const value = useMemo(
    () => ({
      sesion,
      sesionCargada,
      permisos,
      rolLabel,
      config,
      catalogo,
      verificando,
      login,
      cerrarSesion,
    }),
    [
      sesion,
      sesionCargada,
      permisos,
      rolLabel,
      config,
      catalogo,
      verificando,
      login,
      cerrarSesion,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe ser utilizado dentro de un AuthProvider");
  return ctx;
}
