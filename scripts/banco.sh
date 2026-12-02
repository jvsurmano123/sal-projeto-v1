#!/usr/bin/env bash
set -euo pipefail

VERSAO_CLI=2.122.1
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
PROJETO="$(sed -n 's/^project_id *= *"\(.*\)"/\1/p' "$RAIZ/supabase/config.toml")"
CONTAINER_BANCO="supabase_db_$PROJETO"
FORA_DO_ENXUTO=studio,postgres-meta,realtime,storage-api,imgproxy,mailpit,logflare,vector,supavisor
TIPOS_GERADOS=packages/contratos/src/banco.gerado.ts

supabase_cli() {
  pnpm dlx "supabase@$VERSAO_CLI" --workdir "$RAIZ" "$@"
}

testar() {
  docker exec "$CONTAINER_BANCO" rm -rf /tmp/sal
  docker exec "$CONTAINER_BANCO" mkdir -p /tmp/sal
  docker cp "$RAIZ/supabase" "$CONTAINER_BANCO:/tmp/sal/supabase"
  docker exec -e CONEXAO=postgresql://postgres:postgres@127.0.0.1:5432/postgres "$CONTAINER_BANCO" \
    bash /tmp/sal/supabase/tests/replica_local/montar.sh
  expor_schema_central
}

expor_schema_central() {
  docker exec "$CONTAINER_BANCO" psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
    -c "ALTER ROLE authenticator SET pgrst.db_schemas = 'public, graphql_public, central'" \
    -c "NOTIFY pgrst, 'reload config'" \
    -c "NOTIFY pgrst, 'reload schema'"
  echo "ok: schema central exposto na API local (PostgREST)"
}

exigir_schema_central() {
  local existe
  existe="$(docker exec "$CONTAINER_BANCO" psql -U postgres -d postgres -tAc "SELECT to_regnamespace('central') IS NOT NULL")"
  if [ "$existe" != "t" ]; then
    echo "ERRO: o banco local não tem o schema central. Rode antes: pnpm banco:subir && pnpm banco:testar" >&2
    exit 1
  fi
}

formatar_tipos() {
  (cd "$RAIZ" && pnpm exec prettier --stdin-filepath "$TIPOS_GERADOS")
}

gerar_tipos() {
  exigir_schema_central
  supabase_cli gen types typescript --local --schema central | formatar_tipos
}

tipos() {
  local saida
  saida="$(gerar_tipos)"
  printf '%s\n' "$saida" > "$RAIZ/$TIPOS_GERADOS"
  echo "ok: $TIPOS_GERADOS gerado do schema central do banco local"
}

conferir_tipos() {
  local saida
  saida="$(gerar_tipos)"
  if ! diff -u "$RAIZ/$TIPOS_GERADOS" <(printf '%s\n' "$saida"); then
    echo "ERRO: $TIPOS_GERADOS não bate com as migrations (ENG-076). Rode pnpm banco:tipos com o banco local montado e faça commit do arquivo."
    exit 1
  fi
  echo "ok: $TIPOS_GERADOS bate com as migrations"
}

comando="${1:-}"
[ $# -gt 0 ] && shift
case "$comando" in
  subir) supabase_cli start -x "$FORA_DO_ENXUTO" "$@" ;;
  derrubar) supabase_cli stop --no-backup "$@" ;;
  testar) testar ;;
  status) supabase_cli status "$@" ;;
  tipos) tipos ;;
  conferir-tipos) conferir_tipos ;;
  *)
    echo "uso: scripts/banco.sh subir|derrubar|testar|status|tipos|conferir-tipos"
    exit 2
    ;;
esac
