package main

import (
	"embed"
	"io/fs"
	"net/http"
	"os"
	"strings"
)

// ⚠ La directiva siguiente es una instrucción para el compilador de Go, no
// un comentario decorativo: sin ella el binario compila pero la UI responde
// 404 (ya ocurrió en dos limpiezas de código). No borrar.
//
//go:embed all:web/dist
var webDist embed.FS

func handlerWeb(webDir string) http.Handler {
	var raiz fs.FS
	if webDir != "" {
		raiz = os.DirFS(webDir)
	} else {
		sub, err := fs.Sub(webDist, "web/dist")
		if err != nil {
			panic(err)
		}
		raiz = sub
	}
	archivos := http.FileServerFS(raiz)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ruta := strings.TrimPrefix(r.URL.Path, "/")
		// El export estático de Next.js genera <ruta>/index.html por cada vista
		// (trailingSlash: true); fs.ValidPath rechaza la barra final y las URLs
		// de directorio, así que se normaliza antes de buscar. Si la ruta no
		// existe se prueba <ruta>/index.html y, como última instancia, el index
		// raíz (fallback histórico de la SPA).
		ruta = strings.TrimSuffix(ruta, "/")
		if ruta == "" {
			ruta = "index.html"
		}
		if _, err := fs.Stat(raiz, ruta); err != nil {
			if candidata := ruta + "/index.html"; ruta != "index.html" {
				if _, err2 := fs.Stat(raiz, candidata); err2 == nil {
					ruta = candidata
				}
			}
		}
		if _, err := fs.Stat(raiz, ruta); err != nil {
			contenido, err := fs.ReadFile(raiz, "index.html")
			if err != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write(contenido)
			return
		}
		if strings.HasPrefix(ruta, "assets/") || strings.HasPrefix(ruta, "_next/static/") {
			// Los nombres de los assets llevan hash de contenido: cache eterna.
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		archivos.ServeHTTP(w, r)
	})
}
