package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"sena-pedagogica/backend/internal/adaptadores/entrada/api"
	"sena-pedagogica/backend/internal/adaptadores/salida/almacenjson"
	"sena-pedagogica/backend/internal/adaptadores/salida/auditoriajsonl"
	"sena-pedagogica/backend/internal/adaptadores/salida/bcryptseguro"
	"sena-pedagogica/backend/internal/adaptadores/salida/cripto"
	"sena-pedagogica/backend/internal/adaptadores/salida/memoria"
	"sena-pedagogica/backend/internal/adaptadores/salida/respaldo"
	"sena-pedagogica/backend/internal/aplicacion"
)

// Raíz de composición: main construye los adaptadores concretos, los inyecta
// en los casos de uso (capa de aplicación) y conecta el adaptador HTTP. Es
// el único lugar donde se conoce la arquitectura completa; todo lo demás
// trabaja con dominio y puertos.
func main() {
	addr := flag.String("addr", ":8080", "puerto de escucha del servidor")
	dataPath := flag.String("data", "data/paginas.json", "ruta del archivo de datos JSON")
	cuentasPath := flag.String("cuentas", "data/usuarios.json", "ruta del archivo de cuentas (claves con hash bcrypt)")
	auditoriaPath := flag.String("auditoria", "data/auditoria.jsonl", "ruta del registro de auditoría (JSONL)")
	origins := flag.String("cors", "http://localhost:3099,http://127.0.0.1:3099", "orígenes CORS permitidos, separados por coma (por defecto, el loopback en el puerto de desarrollo del frontend: 3099)")
	detrasProxy := flag.Bool("proxy", false, "el servidor corre detrás de un proxy de confianza que establece X-Forwarded-For (la limitación por IP usa esa cabecera)")
	modoDemo := flag.Bool("demo", true, "activa cuentas y clave compartida de demostración; por defecto para este entorno; usa -demo=false en producción")
	tlsCert := flag.String("tls-cert", "", "ruta del certificado PEM para HTTPS directo")
	tlsKey := flag.String("tls-key", "", "ruta de la clave privada PEM para HTTPS directo")
	backupDir := flag.String("backup", "", "crea un respaldo en esta raíz y termina")
	backupKeep := flag.Int("backup-keep", 0, "al crear respaldo, conserva solo los N más recientes; 0 no elimina ninguno")
	restoreDir := flag.String("restore", "", "restaura un respaldo existente y termina")
	usuarioClave := flag.String("set-password", "", "cambia la clave de esta cuenta y termina (uso administrativo)")
	nuevaClave := flag.String("clave", "", "nueva clave para -set-password")
	flag.Parse()
	if (*tlsCert == "") != (*tlsKey == "") {
		log.Fatal("-tls-cert y -tls-key deben proporcionarse juntos")
	}
	if *backupDir != "" && *restoreDir != "" {
		log.Fatal("-backup y -restore son operaciones excluyentes")
	}
	archivosPersistentes := []respaldo.Archivo{
		{Nombre: "paginas.json", Ruta: *dataPath},
		{Nombre: "usuarios.json", Ruta: *cuentasPath},
		{Nombre: "auditoria.jsonl", Ruta: *auditoriaPath, Opcional: true},
	}
	if *backupDir != "" {
		ruta, err := respaldo.Crear(*backupDir, archivosPersistentes)
		if err != nil {
			log.Fatalf("no se pudo crear el respaldo: %v", err)
		}
		if *backupKeep > 0 {
			if n, err := respaldo.Purgar(*backupDir, *backupKeep); err != nil {
				log.Fatalf("no se pudo aplicar la retención de respaldos: %v", err)
			} else if n > 0 {
				log.Printf("retención: %d respaldos antiguos eliminados", n)
			}
		}
		log.Printf("respaldo creado en %s", ruta)
		return
	}
	if *restoreDir != "" {
		pre, err := respaldo.Restaurar(*restoreDir, archivosPersistentes)
		if err != nil {
			log.Fatalf("no se pudo restaurar el respaldo: %v", err)
		}
		log.Printf("respaldo restaurado; copia previa disponible en %s", pre)
		return
	}

	// Adaptadores de salida (implementan los puertos de la capa de aplicación).
	hasher := bcryptseguro.NewHasherBcrypt(10) // costo 10 ≈ 100 ms por clave
	repoCuentas, err := almacenjson.NewRepoCuentasConOpciones(*cuentasPath, hasher, *modoDemo)
	if err != nil {
		log.Fatalf("error inicializando cuentas: %v", err)
	}

	// Modo administrativo: cambiar la clave de una cuenta y salir.
	if *usuarioClave != "" {
		if *nuevaClave == "" {
			log.Fatal("usa -clave para indicar la nueva contraseña")
		}
		hash, err := hasher.Hash(*nuevaClave)
		if err != nil {
			log.Fatalf("no se pudo generar el hash de la nueva clave: %v", err)
		}
		if err := repoCuentas.CambiarClave(*usuarioClave, hash); err != nil {
			log.Fatalf("no se pudo cambiar la clave: %v", err)
		}
		log.Printf("clave de %q actualizada. Nota: la pista de claves del login aplica solo a las cuentas demo sin modificar.", *usuarioClave)
		return
	}
	if !*modoDemo && repoCuentas.TieneClaveDemo() {
		log.Fatal("el archivo de cuentas aún contiene una clave demo conocida; cambia todas las claves con -set-password o inicia explícitamente con -demo")
	}

	repoGuias, err := almacenjson.NewRepoGuias(*dataPath, cripto.NuevoGenerador())
	if err != nil {
		log.Fatalf("error inicializando almacenamiento: %v", err)
	}
	// Migración idempotente a identidad por usuario: las guías antiguas
	// guardaban el autor como nombre legible ("Instructor Carlos Mendoza");
	// desde ahora se guarda el usuario de la cuenta ("cmendoza").
	if n, err := repoGuias.MigrarAutores(repoCuentas.UsuarioDeNombre); err != nil {
		log.Fatalf("migración de autores: %v", err)
	} else if n > 0 {
		log.Printf("migración: %d páginas pasaron de autor por nombre a autor por usuario", n)
	}

	registro := auditoriajsonl.NewAuditoria(*auditoriaPath)
	sesiones := memoria.NewSesiones()
	limitador := memoria.NewLimitadorLogin()

	// Casos de uso (capa de aplicación): orquestan dominio + puertos.
	servicioGuias := aplicacion.NewServicioGuias(repoGuias, repoCuentas, registro)
	servicioAcceso := aplicacion.NewServicioAcceso(sesiones, repoCuentas, hasher, limitador, registro)
	servicioConsulta := aplicacion.NewServicioConsultaConDemo(repoCuentas, registro, almacenjson.ClaveDemo, *modoDemo)

	var originsPermitidos []string
	for _, o := range strings.Split(*origins, ",") {
		if o = strings.TrimSpace(o); o != "" {
			originsPermitidos = append(originsPermitidos, o)
		}
	}

	// Adaptador de entrada HTTP + interfaz web embebida.
	mux := http.NewServeMux()
	api.RegistrarRutas(mux, api.Dependencias{
		Guias:        servicioGuias,
		Acceso:       servicioAcceso,
		Consulta:     servicioConsulta,
		Sesiones:     sesiones,
		Cuentas:      repoCuentas,
		ConfiarProxy: *detrasProxy,
	})
	// El mux de Go 1.22 prioriza los patrones /api/... sobre "/", así que el
	// servidor de estáticos solo recibe lo que no es API.
	mux.Handle("/", handlerWeb(""))

	// Poda periódica de sesiones expiradas.
	go func() {
		ticker := time.NewTicker(10 * time.Minute)
		defer ticker.Stop()
		for range ticker.C {
			if n := sesiones.Limpieza(); n > 0 {
				log.Printf("limpieza de sesiones: %d expiradas eliminadas", n)
			}
		}
	}()

	// Timeouts: sin ellos, un cliente lento puede sostener conexiones y
	// agotar los recursos del servidor (slowloris).
	srv := &http.Server{
		Addr:              *addr,
		Handler:           api.EncabezadosSeguridadConHSTS(api.Cors(originsPermitidos)(api.LimiteCuerpo(api.TamanoMaximoCuerpo)(mux)), *tlsCert != ""),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	// Apagado graceful: Ctrl-C o SIGTERM dejan de aceptar conexiones nuevas,
	// terminan las en curso (máx. 10 s) y las mutaciones ya quedaron en disco
	// (escritura atómica) antes de salir.
	ctx, detener := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer detener()
	errServidor := make(chan error, 1)
	go func() {
		if *tlsCert != "" {
			errServidor <- srv.ListenAndServeTLS(*tlsCert, *tlsKey)
			return
		}
		errServidor <- srv.ListenAndServe()
	}()

	esquema := "http"
	if *tlsCert != "" {
		esquema = "https"
	}
	log.Printf("Gestión de Páginas Pedagógicas SENA (API + interfaz web) en %s://localhost%s", esquema, *addr)
	select {
	case err := <-errServidor:
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("servidor: %v", err)
		}
	case <-ctx.Done():
		log.Print("señal de apagado recibida, cerrando el servidor…")
	}
	ctxApagado, cancelar := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelar()
	if err := srv.Shutdown(ctxApagado); err != nil {
		log.Printf("apagado forzado por tiempo de espera: %v", err)
	}
	log.Print("servidor detenido")
}
