/**
 * ============================================================================
 * CAPA DE ADAPTACIÓN: Configuración General del Sistema
 * ============================================================================
 * Al adaptar este starter kit a otro sistema, edita exclusivamente estos valores.
 * No modifiques el núcleo de componentes visuales en components/.
 */

export const appConfig = {
  // Nombre del sistema (máximo 25 caracteres para evitar saltos en header)
  name: "Clio",
  shortName: "Clio",
  // Lema provisional del piloto: reemplazar cuando se defina el definitivo.
  tagline: "Lema por definir",
  version: "2.0.0",
  normative: "Resolución 1825 de 2024 (SENA MIV)",
  fullName: "Clio · Gestión de Páginas Pedagógicas",
  entity: "Servicio Nacional de Aprendizaje · SENA",

  // Rutas y marcas. Los valores marcados como PLACEHOLDER usan arte
  // provisional de Clio; sustituir por el logo definitivo cuando exista.
  brand: {
    logoBlack: "/img/logo-clio-marca.png",
    logoSena: "/img/LogoSena.png",
    logoWhite: "/img/logo-clio-mark.svg",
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
  },

  // Consulta del listado: límite aceptado por GET /api/paginas (backend
  // valida como máximo 100 por solicitud).
  listado: {
    limiteMaximo: 100,
    limiteAuditoria: 12,
  },
};

export default appConfig;
