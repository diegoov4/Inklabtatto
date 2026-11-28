#!/usr/bin/env bash
# Sube una carpeta a un bucket R2 (solo los archivos que han cambiado).
# Uso: scripts/upload-site.sh [carpeta] [bucket]   (por defecto: public inklab-site)
# Requiere CLOUDFLARE_API_TOKEN con permiso de R2 (o un proxy que lo inyecte).
set -euo pipefail
cd "$(dirname "$0")/.."
ACCOUNT="${CLOUDFLARE_ACCOUNT_ID:-2324b632f7e2be90b29ac0ad9a77dbf6}"
SRC="${1:-public}"
BUCKET="${2:-inklab-site}"
CACHE=".upload-cache-$BUCKET"
touch "$CACHE"
upload() {
  f="$1"; key="${f#$SRC/}"
  base="${key%%\?*}"; base="${base%%%3F*}"   # quita "?ver=..." para saber el tipo real
  case "$base" in
    *.html) t='text/html; charset=utf-8';; *.css) t='text/css; charset=utf-8';; *.js) t='text/javascript; charset=utf-8';;
    *.json) t='application/json';; *.svg) t='image/svg+xml';; *.webp) t='image/webp';; *.jpg|*.jpeg) t='image/jpeg';;
    *.png) t='image/png';; *.gif) t='image/gif';; *.ico) t='image/x-icon';; *.mp4) t='video/mp4';; *.webm) t='video/webm';;
    *.woff2) t='font/woff2';; *.woff) t='font/woff';; *.ttf) t='font/ttf';; *.eot) t='application/vnd.ms-fontobject';;
    *.xml) t='application/xml';; *.txt) t='text/plain; charset=utf-8';; *) t='application/octet-stream';;
  esac
  for i in 1 2 3 4; do
    code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT -H "content-type: $t" -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN:-proxy}" --data-binary "@$f" \
      "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/r2/buckets/$BUCKET/objects/$(printf %s "$key" | jq -sRr @uri)")
    [ "$code" = 200 ] && { echo "$(sha1sum "$f")"; return 0; }
    sleep $((i*2))
  done
  echo "FALLO $f ($code)" >&2; return 1
}
export -f upload; export ACCOUNT BUCKET SRC
changed=$(find "$SRC" -type f | sort | while read -r f; do h=$(sha1sum "$f"); grep -qxF "$h" "$CACHE" || echo "$f"; done)
n=$(printf '%s\n' "$changed" | grep -c . || true)
echo "Archivos a subir: $n"
[ "$n" -eq 0 ] && exit 0
status=0
printf '%s\n' "$changed" | xargs -P 6 -I{} bash -c 'upload "$@"' _ {} >> "$CACHE.new" || status=1
# Actualiza la caché: elimina hashes antiguos de los archivos subidos y añade los nuevos
grep -vFf <(printf '%s\n' "$changed" | sed 's/^/  /') "$CACHE" > "$CACHE.tmp" || true
cat "$CACHE.new" >> "$CACHE.tmp"; mv "$CACHE.tmp" "$CACHE"; rm -f "$CACHE.new"
[ "$status" = 0 ] && echo "Subida completada." || { echo "Subida terminada con errores (ver FALLO arriba)."; exit 1; }
