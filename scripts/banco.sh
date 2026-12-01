#!/usr/bin/env bash
set -euo pipefail

VERSAO_CLI=2.122.1
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
PROJETO="$(sed -n 's/^project_id *= *"\(.*\)"/\1/p' "$RAIZ/supabase/config.toml")"
CONTAINER_BANCO="supabase_db_$PROJETO"
FORA_DO_ENXUTO=studio,postgres-meta,realtime,storage-api,imgproxy,mailpit,logflare,vector,supavisor

supabase_cli() {
  pnpm dlx "supabase@$VERSAO_CLI" --workdir "$RAIZ" "$@"
}

testar() {
  docker exec "$CONTAINER_BANCO" rm -rf /tmp/sal
  docker exec "$CONTAINER_BANCO" mkdir -p /tmp/sal
  docker cp "$RAIZ/supabase" "$CONTAINER_BANCO:/tmp/sal/supabase"
  docker exec -e CONEXAO=postgresql://postgres:postgres@127.0.0.1:5432/postgres "$CONTAINER_BANCO" \
    bash /tmp/sal/supabase/tests/replica_local/montar.sh
}

comando="${1:-}"
[ $# -gt 0 ] && shift
case "$comando" in
  subir) supabase_cli start -x "$FORA_DO_ENXUTO" "$@" ;;
  derrubar) supabase_cli stop --no-backup "$@" ;;
  testar) testar ;;
  status) supabase_cli status "$@" ;;
  *)
    echo "uso: scripts/banco.sh subir|derrubar|testar|status"
    exit 2
    ;;
esac
