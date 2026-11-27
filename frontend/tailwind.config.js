/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#39A900",
          hover: "#2D8500",
          accessible: "#2D8600",
          darkGreen: "#007832",
          limeEnd: "#65A30D",
        },
        miv: {
          verdeOscuro: "#007832",
          azulOscuro: "#00304D", // Solo acentos claros; nunca en dark:*
          cyan: "#50E5F9",
          purpura: "#71277A",
          amarillo: "#FDC300",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Work Sans",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      screens: {
        sm: "640px",
        md: "768px", // Corte unificado Sidebar / Drawer
        lg: "1024px",
        xl: "1280px",
        "2xl": "1536px",
      },
      zIndex: {
        0: "0",
        20: "20",
        40: "40",
        50: "50",
        60: "60",
        70: "70",
        80: "80",
        90: "90",
      },
      borderRadius: {
        control: "8px",
        compact: "12px",
        card: "16px",
        pill: "9999px",
      },
      boxShadow: {
        sm: "0 1px 3px 0 rgba(15, 23, 42, 0.10), 0 1px 2px -1px rgba(15, 23, 42, 0.10)",
        md: "0 4px 6px -1px rgba(15, 23, 42, 0.10), 0 2px 4px -2px rgba(15, 23, 42, 0.10)",
        modal: "0 20px 40px -15px rgba(0, 0, 0, 0.25)",
      },
    },
  },
  plugins: [],
};
