/*
 * Aplica las preferencias visuales antes del primer pintado para evitar FOUC/FART.
 * Este archivo se carga con estrategia beforeInteractive y respeta la CSP del backend.
 */
(function inicializarPreferenciasVisuales() {
  var root = document.documentElement;

  try {
    var temaGuardado = localStorage.getItem("theme");
    var prefiereOscuro = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var esOscuro = temaGuardado === "dark" || (!temaGuardado && prefiereOscuro);

    root.classList.toggle("dark", esOscuro);
    root.style.colorScheme = esOscuro ? "dark" : "light";

    if (localStorage.getItem("app_highContrast") === "true") {
      root.classList.add("high-contrast");
    }

    var tamanoFuente = localStorage.getItem("app_fontSize");
    if (tamanoFuente && /^(14|16|18|20)px$/.test(tamanoFuente)) {
      root.style.fontSize = tamanoFuente;
      root.dataset.fontSize = tamanoFuente;
    }
  } catch (error) {
    // Las preferencias son opcionales; la interfaz puede continuar sin ellas.
  }

  root.dataset.themeReady = "true";
})();
