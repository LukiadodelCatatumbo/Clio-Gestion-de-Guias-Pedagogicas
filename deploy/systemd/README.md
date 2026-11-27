# Unidades systemd

Estos archivos son plantillas de operación para Linux. Antes de instalarlos,
reemplaza como mínimo:

- `/opt/sena-pedagogica` por la ruta real del binario y el proyecto.
- `sena-pedagogica` por el usuario y grupo de servicio reales.
- `https://pedagogica.example.edu.co` por el origen real de la interfaz.
- Las rutas de `/var/lib` y `/var/backups` según la política del servidor.

El servicio principal escucha en `127.0.0.1:8080`, pensado para quedar detrás
de un proxy TLS. Si el binario atenderá HTTPS directamente, cambia `ExecStart`
para incluir `-tls-cert` y `-tls-key` y usa el origen HTTPS correspondiente.

## Instalación de ejemplo

```bash
sudo install -d -o sena-pedagogica -g sena-pedagogica /var/lib/sena-pedagogica
sudo install -d -o sena-pedagogica -g sena-pedagogica /var/backups/sena-pedagogica
sudo install -m 0644 deploy/systemd/sena-pedagogica.service /etc/systemd/system/
sudo install -m 0644 deploy/systemd/sena-pedagogica-backup.service /etc/systemd/system/
sudo install -m 0644 deploy/systemd/sena-pedagogica-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now sena-pedagogica.service
sudo systemctl enable --now sena-pedagogica-backup.timer
```

El temporizador ejecuta el respaldo diariamente alrededor de las 02:30,
con un retraso aleatorio de hasta 15 minutos, y conserva los 30 respaldos más
recientes.

## Comprobación

```bash
systemctl status sena-pedagogica.service
systemctl list-timers sena-pedagogica-backup.timer
sudo systemctl start sena-pedagogica-backup.service
journalctl -u sena-pedagogica-backup.service --no-pager
```

La restauración sigue siendo manual e intencional:

```bash
sudo systemctl stop sena-pedagogica.service
sudo -u sena-pedagogica /opt/sena-pedagogica/sena-api \
  -data /var/lib/sena-pedagogica/paginas.json \
  -cuentas /var/lib/sena-pedagogica/usuarios.json \
  -auditoria /var/lib/sena-pedagogica/auditoria.jsonl \
  -restore /var/backups/sena-pedagogica/sena-YYYYMMDDTHHMMSS.NNNNNNNNNZ
sudo systemctl start sena-pedagogica.service
```

El comando crea una copia previa antes de restaurar y rechaza archivos cuyo
hash SHA-256 no coincida con el manifiesto.
