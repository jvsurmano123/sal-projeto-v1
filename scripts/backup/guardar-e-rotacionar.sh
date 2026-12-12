#!/usr/bin/env bash
set -euo pipefail

PASTA_DOS_SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
ENTRADA="${1:-}"
COPIAS="${2:-}"
GRUPO_DE_LEITURA="${GRUPO_DE_LEITURA:-}"
HOJE="${HOJE_DA_ROTACAO:-$(TZ=America/Sao_Paulo date +%F)}"
ARQUIVOS_ESPERADOS="SHA256SUMS banco.dump.age contagens.tsv.age storage.tar.age"
ARQUIVOS_ESPERADOS_COMPLETA="SHA256SUMS STORAGE_COMPLETO banco.dump.age contagens.tsv.age storage.tar.age"

if [ -z "$ENTRADA" ] || [ -z "$COPIAS" ] || [ ! -d "$ENTRADA" ] || [ ! -d "$COPIAS" ]; then
  echo "uso: guardar-e-rotacionar.sh <pasta-de-entrada> <pasta-das-copias>" >&2
  exit 2
fi
[[ "$HOJE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || {
  echo "ERRO: HOJE_DA_ROTACAO precisa ser AAAA-MM-DD." >&2
  exit 2
}

ANTEONTEM="$(date -d "$HOJE -2 days" +%F)"
AMANHA="$(date -d "$HOJE +1 day" +%F)"
PROBLEMAS=0
GUARDADAS=0

recusar() {
  echo "recusada: $1 ($2)" >&2
  PROBLEMAS=$((PROBLEMAS + 1))
}

for PASTA in "$ENTRADA"/*; do
  [ -e "$PASTA" ] || [ -L "$PASTA" ] || continue
  NOME="$(basename "$PASTA")"
  if [ -L "$PASTA" ] || [ ! -d "$PASTA" ]; then
    recusar "$NOME" "não é uma pasta comum"
    continue
  fi
  if ! [[ "$NOME" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || ! date -d "$NOME" +%F >/dev/null 2>&1; then
    recusar "$NOME" "nome fora do formato AAAA-MM-DD"
    continue
  fi
  [ -f "$PASTA/SHA256SUMS" ] || continue
  if [[ "$NOME" < "$ANTEONTEM" || "$NOME" > "$AMANHA" ]]; then
    recusar "$NOME" "data fora da janela de $ANTEONTEM a $AMANHA"
    continue
  fi
  if [ -e "$COPIAS/$NOME" ]; then
    recusar "$NOME" "já existe uma cópia guardada com esta data; ela não é substituída"
    continue
  fi
  if [ -n "$(find "$PASTA" -mindepth 1 ! -type f -print -quit)" ]; then
    recusar "$NOME" "tem link, pasta ou arquivo especial dentro"
    continue
  fi
  PRESENTES="$(cd "$PASTA" && find . -mindepth 1 -printf '%P\n' | LC_ALL=C sort | tr '\n' ' ' | sed 's/ $//')"
  if [ "$PRESENTES" != "$ARQUIVOS_ESPERADOS" ] && [ "$PRESENTES" != "$ARQUIVOS_ESPERADOS_COMPLETA" ]; then
    recusar "$NOME" "arquivos diferentes do esperado"
    continue
  fi
  if ! (cd "$PASTA" && sha256sum --quiet --strict -c SHA256SUMS >/dev/null 2>&1); then
    recusar "$NOME" "a soma de verificação não confere"
    continue
  fi
  rm -rf "${COPIAS:?}/.${NOME:?}.novo"
  mv "${PASTA%/}" "$COPIAS/.$NOME.novo"
  if [ -n "$GRUPO_DE_LEITURA" ]; then
    chown -R "root:$GRUPO_DE_LEITURA" "$COPIAS/.$NOME.novo"
  fi
  chmod 750 "$COPIAS/.$NOME.novo"
  find "$COPIAS/.$NOME.novo" -mindepth 1 -maxdepth 1 -type f -exec chmod 640 {} +
  mv -T "$COPIAS/.$NOME.novo" "$COPIAS/$NOME"
  GUARDADAS=$((GUARDADAS + 1))
done

echo "guardadas: $GUARDADAS; recusadas: $PROBLEMAS"
node "$PASTA_DOS_SCRIPTS/rotacionar-backups.mjs" "$COPIAS" --apagar
[ "$PROBLEMAS" -eq 0 ]
