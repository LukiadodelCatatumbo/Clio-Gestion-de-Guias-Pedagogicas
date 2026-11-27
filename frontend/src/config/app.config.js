/**
 * ============================================================================
 * CAPA DE ADAPTACIÓN: Configuración General del Sistema
 * ============================================================================
 * Al adaptar este starter kit a otro sistema, edita exclusivamente estos valores.
 * No modifiques el núcleo de componentes visuales en components/.
 */

export const appConfig = {
  // Nombre del sistema (máximo 25 caracteres para evitar saltos en header)
  name: "Páginas Pedagógicas",
  shortName: "SENA",
  tagline: "Guías de aprendizaje",
  version: "2.0.0",
  normative: "Resolución 1825 de 2024 (SENA MIV)",
  fullName: "Gestión de Páginas Pedagógicas",
  entity: "Servicio Nacional de Aprendizaje · SENA",

  // Rutas y marcas
  brand: {
    logoBlack: "/img/logo-black.png",
    logoSena: "/img/LogoSena.png",
    logoWhite: "/img/logo-white.png",
    logoGreen: "/img/Logo-sena-green.png",
    favicon: "/favicon.ico",
    loginBackground: "/img/sena-fondo-login.jpg",
  },

  // Perfil por defecto para cabecera institucional (se reemplaza por la
  // sesión real cuando existe: AuthContext alimenta el Header).
  defaultUser: {
    name: "Usuario",
    email: "usuario@sena.edu.co",
    role: "Invitado",
    initials: "US",
  },

  // Rutas canónicas
  routes: {
    home: "/dashboard",
    login: "/login",
    nuevaGuia: "/guias/nueva",
    auditoria: "/auditoria",
    notFound: "/404",
  },

  // Consulta del listado: límite aceptado por GET /api/paginas (backend
  // valida como máximo 100 por solicitud).
  listado: {
    limiteMaximo: 100,
    limiteAuditoria: 12,
  },
};

export default appConfig;
