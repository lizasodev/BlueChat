#!/bin/sh
# Servidor espejo (BetaChat): recibe por stdin un tar con auth.json y users.json del principal.
# Se usa como command= forzado en authorized_keys: esa clave no puede hacer nada más.
set -eu
DATA="${BLUECHAT_DATA_DIR:-$HOME/Utils/BlueChat/data}"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
head -c 2000000 | tar -x -C "$TMP" auth.json users.json
for f in auth.json users.json; do
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1]))' "$TMP/$f"
  chmod 600 "$TMP/$f"
  mv "$TMP/$f" "$DATA/$f.new" && mv "$DATA/$f.new" "$DATA/$f"
done
