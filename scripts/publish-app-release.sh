#!/usr/bin/env bash
# Copia el APK de una versión del repositorio privado (lizasodev/BlueChat) al público de versiones
# (lizasodev/BlueChat-releases), que es el que consulta la app de Android para actualizarse.
# Espera a que el workflow «Instaladores» de esa versión termine.
# Uso: bash scripts/publish-app-release.sh v2.7.1
set -euo pipefail

TAG="${1:?Uso: publish-app-release.sh <tag, p. ej. v2.7.1>}"
PRIVATE="lizasodev/BlueChat"
PUBLIC="lizasodev/BlueChat-releases"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "Esperando a que se compilen los instaladores de $TAG…"
for _ in $(seq 1 120); do
  state="$(gh run list -R "$PRIVATE" -w Instaladores --json headBranch,status,conclusion \
    -q "map(select(.headBranch == \"$TAG\")) | first | \"\(.status) \(.conclusion)\"")"
  case "$state" in
    "completed success") break ;;
    completed*) echo "El workflow de $TAG ha fallado ($state)." >&2; exit 1 ;;
  esac
  sleep 30
done
[ "$state" = "completed success" ] || { echo "Se agotó la espera." >&2; exit 1; }

gh release download "$TAG" -R "$PRIVATE" -D "$WORK" -p '*.apk' -p 'SHA256SUMS.txt'
APK="$(ls "$WORK"/*.apk)"
# Solo la línea del APK: el repositorio público no lleva el resto de instaladores
grep " $(basename "$APK")\$" "$WORK/SHA256SUMS.txt" > "$WORK/SHA256SUMS.app.txt"
mv "$WORK/SHA256SUMS.app.txt" "$WORK/SHA256SUMS.txt"

NOTES="$(gh release view "$TAG" -R "$PRIVATE" --json body -q .body)"
TITLE="$(gh release view "$TAG" -R "$PRIVATE" --json name -q .name)"
if gh release view "$TAG" -R "$PUBLIC" >/dev/null 2>&1; then
  gh release upload "$TAG" -R "$PUBLIC" "$APK" "$WORK/SHA256SUMS.txt" --clobber
else
  gh release create "$TAG" -R "$PUBLIC" --title "$TITLE" --notes "$NOTES" "$APK" "$WORK/SHA256SUMS.txt"
fi
echo "Publicado: https://github.com/$PUBLIC/releases/tag/$TAG"
