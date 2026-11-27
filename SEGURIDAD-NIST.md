# Estrategia de seguridad basada en NIST CSF 2.0

## Propósito

Este documento establece una línea base de seguridad para Gestión de Páginas
Pedagógicas SENA. Usa NIST Cybersecurity Framework (CSF) 2.0 como marco de
organización y NIST SP 800-63B-4 como referencia específica para autenticación
y gestión de credenciales.

NIST CSF es un marco de gestión y mejora continua; no significa que la
aplicación esté certificada. La evidencia de cada control debe conservarse en
el código, las pruebas, la configuración y los procedimientos operativos.

Referencias oficiales:

- [NIST Cybersecurity Framework 2.0](https://www.nist.gov/cyberframework)
- [NIST SP 800-63-4, Digital Identity Guidelines](https://csrc.nist.gov/pubs/sp/800/63/4/final)
- [NIST SP 800-63B-4, Authentication and Authenticator Management](https://pages.nist.gov/800-63-4/sp800-63b.html)

## Alcance

La estrategia cubre:

- API Go y sus adaptadores de entrada y salida.
- Interfaz React cuando afecta autenticación o autorización.
- Cuentas, sesiones, guías y auditoría.
- Archivos `backend/data/` y el proceso de despliegue.
- Desarrollo, pruebas y operación del binario único.

No se declara todavía cumplimiento legal, certificación ISO/IEC 27001 ni
conformidad completa con NIST. Es una hoja de ruta técnica y operativa.

## Estado actual resumido

| Función NIST | Estado | Evidencia actual | Siguiente necesidad |
|---|---|---|---|
| Gobernar | Parcial | Roles, permisos y configuración documentados | Política, responsables, riesgos y revisión periódica |
| Identificar | Parcial | Código, datos JSON, dependencias y endpoints conocidos | Inventario formal, clasificación de datos y dependencias |
| Proteger | Implementado con pendientes | bcrypt, sesiones, RBAC, rate limiting, CORS, límites de cuerpo, timeouts | HTTPS, encabezados, política de producción y gestión de secretos |
| Detectar | Parcial | Auditoría JSONL y logs del servidor | Alertas, retención, revisión e integridad del registro |
| Responder | Pendiente | Revocación individual por logout | Procedimiento de incidentes y responsables |
| Recuperar | Pendiente | Escritura atómica y apagado graceful | Copias de seguridad, restauración probada y continuidad |

## Principios de la implementación

1. La autorización se valida siempre en el servidor; la interfaz solo refleja
   los permisos para mejorar la experiencia.
2. La seguridad debe tener una única fuente de verdad, preferiblemente en el
   dominio y los casos de uso.
3. Los datos sensibles no se guardan en texto plano.
4. Cada control debe tener una prueba o evidencia verificable.
5. Las sesiones actuales se mantienen mientras exista un solo backend. JWT no
   se incorpora como sustitución automática: es un formato de token, no un
   marco de seguridad.
6. Las cuentas demo y la clave compartida son exclusivamente para desarrollo o
   demostración; no deben usarse en producción.

## Controles ya implementados

### Identidad y acceso

- Hash bcrypt para las contraseñas, con costo 10 en producción.
- Sesiones Bearer en memoria con expiración de 8 horas y renovación deslizante.
- Revocación de sesión mediante logout.
- Matriz centralizada de permisos por rol.
- Validación de propiedad y estado de la guía dentro de la operación atómica.
- Separación entre identidad estable (`usuario`) y nombre visible.

### Protección de la aplicación

- CORS con lista explícita de orígenes permitidos.
- Límite máximo de cuerpo HTTP de 1 MiB.
- Timeouts de lectura, escritura e inactividad.
- Limitación de login por IP y bloqueo temporal por cuenta.
- IDs generados con `crypto/rand`.
- Escritura atómica de los archivos JSON.
- Protección contra carreras de actualización mediante `ActualizarSi`.
- Modo demo predeterminado para este entorno; producción se activa con
  `-demo=false` y rechaza cuentas que aún usan la clave demo conocida.
- Encabezados HTTP defensivos: CSP, `nosniff`, `DENY`, política de referer y
  permisos del navegador.

### Detección y trazabilidad

- Auditoría de login, fallos, logout y mutaciones de guías.
- Auditoría persistida en JSONL y reflejada en los logs del servidor.
- Endpoint restringido para consultar los registros.
- Pruebas de integración, concurrencia, expiración, rate limiting y escritura
  atómica.

## Hoja de ruta priorizada

### Prioridad 1: producción segura

1. Separar el modo demo del modo producción:
   - [x] impedir la creación automática de cuentas compartidas con
     `-demo=false`;
   - [x] exigir configuración explícita de cuentas iniciales en una instalación
     nueva;
   - [x] evitar exponer `demo.clave` y la lista de cuentas fuera del modo demo;
   - [x] impedir el arranque de producción si las cuentas existentes aún usan
     credenciales demo conocidas.
2. [x] Soportar HTTPS directo con certificado y clave, incluyendo HSTS cuando
   el proceso atiende directamente sobre TLS. El proxy de producción debe
   continuar imponiendo HTTPS hacia el exterior.
3. [x] Agregar encabezados de seguridad HTTP, como una política CSP revisada,
   `X-Content-Type-Options`, `Referrer-Policy` y una política de frame.
4. Definir una política de gestión de secretos y permisos de los archivos en
   `backend/data/`.
5. Revisar el almacenamiento del token en el frontend y definir una estrategia
   de sesión adecuada para producción.

### Prioridad 2: detectar y responder

1. Agregar filtros y paginación al endpoint de auditoría.
2. Definir retención, respaldo y protección del archivo de auditoría.
3. Crear un procedimiento para: detectar, contener, revocar sesiones, cambiar
   credenciales, preservar evidencia y comunicar un incidente.
4. Añadir alertas o revisiones periódicas para múltiples fallos de login,
   cambios de permisos y eliminaciones.

### Prioridad 3: recuperar y mejorar continuamente

1. [x] Crear respaldos verificables de `paginas.json`, `usuarios.json` y
   `auditoria.jsonl` mediante `-backup`.
2. [x] Restaurar con verificación de hashes y copia previa automática mediante
   `-restore`.
3. [x] Proporcionar programación automática diaria con systemd, retención de
   30 respaldos y documentación de instalación. Falta definir en el entorno
   real los objetivos de recuperación y responsables.
4. Ejecutar periódicamente tests, `go vet`, `go test -race`, lint y revisión de
   dependencias.
5. Revisar esta estrategia después de cambios importantes o incidentes.

## Criterios para declarar un control terminado

Un control solo se marcará como terminado cuando tenga:

1. Implementación o procedimiento escrito.
2. Responsable definido.
3. Evidencia reproducible: test, configuración, log o acta de revisión.
4. Criterio de revisión periódica.
5. Registro de riesgos o excepciones, si aplica.

## Diferencia entre desarrollo y producción

El entorno actual contiene cuentas demo y una clave compartida visible para
facilitar las pruebas. Ese comportamiento es deliberado para demostración,
pero no satisface una configuración de producción.

Antes de desplegar en producción deben cambiarse, como mínimo:

- claves demo por credenciales individuales;
- HTTPS obligatorio;
- secretos fuera del código y de los archivos públicos;
- respaldo y permisos restringidos para `backend/data/`;
- revisión de la política de sesiones;
- monitoreo y procedimiento de incidentes.

## Decisión sobre JWT

La aplicación conserva sesiones opacas almacenadas en el servidor. Esta opción
es apropiada para la arquitectura actual de un solo backend y permite revocar
una sesión inmediatamente.

JWT podrá evaluarse si el sistema incorpora varios servicios, clientes móviles
o autenticación federada. Si se adopta, deberá definirse una lista explícita
de algoritmos, validar emisor, audiencia y expiración, usar rotación de claves
y diseñar revocación o expiraciones cortas.
