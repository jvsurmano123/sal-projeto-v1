#!/usr/bin/env bash
set -euo pipefail

falhar() {
  echo "ERRO: $*" >&2
  exit 1
}

OPERACAO="${1:-}"
PASTA_LOCAL="${2:-}"
[[ "$OPERACAO" =~ ^(enviar|baixar-a-mais-recente)$ ]] || falhar "uso: transferir-vps.sh enviar|baixar-a-mais-recente <pasta-local>"
[ -n "$PASTA_LOCAL" ] || falhar "informe a pasta local."
[ -n "${VPS_SSH_CHAVE:-}" ] || falhar "VPS_SSH_CHAVE não definida."
[ -n "${VPS_SSH_HOSTS_CONHECIDOS:-}" ] || falhar "VPS_SSH_HOSTS_CONHECIDOS não definida."
[[ "${VPS_SSH_HOST:-}" =~ ^[A-Za-z0-9.-]+$ ]] || falhar "VPS_SSH_HOST precisa ser um nome ou IP."
[[ "${VPS_SSH_USUARIO:-}" =~ ^[a-z_][a-z0-9_-]*$ ]] || falhar "VPS_SSH_USUARIO inválido."
PORTA="${VPS_SSH_PORTA:-22}"
[[ "$PORTA" =~ ^[0-9]{1,5}$ ]] || falhar "VPS_SSH_PORTA precisa ser um número."

PASTA_SSH="$(mktemp -d)"
trap 'rm -rf "$PASTA_SSH"' EXIT
printf '%s\n' "$VPS_SSH_CHAVE" >"$PASTA_SSH/chave"
printf '%s\n' "$VPS_SSH_HOSTS_CONHECIDOS" >"$PASTA_SSH/hosts"
chmod 600 "$PASTA_SSH/chave" "$PASTA_SSH/hosts"
SSH="ssh -i $PASTA_SSH/chave -p $PORTA -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$PASTA_SSH/hosts"
REMOTO="$VPS_SSH_USUARIO@$VPS_SSH_HOST"

if [ "$OPERACAO" = "enviar" ]; then
  DATA="$(basename "$PASTA_LOCAL")"
  [[ "$DATA" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || falhar "a pasta a enviar precisa se chamar AAAA-MM-DD."
  [ -f "$PASTA_LOCAL/SHA256SUMS" ] || falhar "a cópia não tem o SHA256SUMS."
  rsync -r --times --chmod=D750,F640 --exclude=SHA256SUMS -e "$SSH" "$PASTA_LOCAL" "$REMOTO:"
  rsync --times --chmod=F640 -e "$SSH" "$PASTA_LOCAL/SHA256SUMS" "$REMOTO:$DATA/"
  echo "ok: cópia $DATA enviada para a pasta de entrada da VPS ($(du -sb "$PASTA_LOCAL" | cut -f1) bytes)."
  exit 0
fi

rsync --list-only -e "$SSH" "$REMOTO:" >"$PASTA_SSH/lista" || falhar "não conseguiu listar as cópias da VPS (conexão ou chave)."
DATA="$(awk '{ print $NF }' "$PASTA_SSH/lista" | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' | sort | tail -n1 || true)"
[ -n "$DATA" ] || falhar "a VPS não tem nenhuma cópia guardada."
mkdir -p "$PASTA_LOCAL"
rsync -r --times -e "$SSH" "$REMOTO:$DATA/" "$PASTA_LOCAL/$DATA/"
echo "$DATA" >"$PASTA_LOCAL/MAIS_RECENTE"
echo "ok: cópia $DATA baixada da VPS ($(du -sb "$PASTA_LOCAL/$DATA" | cut -f1) bytes)."
