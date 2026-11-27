/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Export estático: el binario Go embebe out/ con go:embed (web.go) y sirve
  // API + UI en un solo proceso. trailingSlash hace que cada ruta genere
  // carpeta/index.html, que http.FileServer sirve directo.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
