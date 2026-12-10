#!/usr/bin/env bash
set -euo pipefail

VERSAO_CLI=2.122.1
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
CONFIG="$RAIZ/supabase/config.toml"

valor_do_config() {
  awk -v secao="[$1]" -v chave="$2" '
    /^\[/ { atual = $0 }
    atual == secao && $1 == chave { gsub(/[" ]/, "", $3); print $3; exit }
  ' "$CONFIG"
}

PROJETO="${CENTRAL_BANCO_PROJETO:-$(sed -n 's/^project_id *= *"\(.*\)"/\1/p' "$CONFIG")}"
DESLOCAMENTO="${CENTRAL_BANCO_DESLOCAMENTO:-0}"

if ! [[ "$PROJETO" =~ ^[a-z0-9][a-z0-9_-]*$ ]]; then
  echo "ERRO: CENTRAL_BANCO_PROJETO precisa ter só letras minúsculas, números, - e _ (recebi: $PROJETO)" >&2
  exit 2
fi
if ! [[ "$DESLOCAMENTO" =~ ^[0-9]{1,4}$ ]]; then
  echo "ERRO: CENTRAL_BANCO_DESLOCAMENTO precisa ser um número inteiro de 0 a 9999 (recebi: $DESLOCAMENTO)" >&2
  exit 2
fi

deslocar() {
  echo $(($1 + DESLOCAMENTO))
}

export SUPABASE_PROJECT_ID="$PROJETO"
export SUPABASE_API_PORT="$(deslocar "$(valor_do_config api port)")"
export SUPABASE_DB_PORT="$(deslocar "$(valor_do_config db port)")"
export SUPABASE_DB_SHADOW_PORT="$(deslocar "$(valor_do_config db shadow_port)")"
export SUPABASE_DB_POOLER_PORT="$(deslocar "$(valor_do_config db.pooler port)")"
export SUPABASE_STUDIO_PORT="$(deslocar "$(valor_do_config studio port)")"
export SUPABASE_INBUCKET_PORT="$(deslocar "$(valor_do_config local_smtp port)")"
export SUPABASE_ANALYTICS_PORT="$(deslocar "$(valor_do_config analytics port)")"
export SUPABASE_EDGE_RUNTIME_INSPECTOR_PORT="$(deslocar "$(valor_do_config edge_runtime inspector_port)")"
CONTAINER_BANCO="supabase_db_$PROJETO"
FORA_DO_ENXUTO=studio,postgres-meta,realtime,imgproxy,mailpit,logflare,vector,supavisor
TIPOS_GERADOS=packages/contratos/src/banco.gerado.ts

supabase_cli() {
  pnpm dlx "supabase@$VERSAO_CLI" --workdir "$RAIZ" "$@"
}

testar() {
  docker exec "$CONTAINER_BANCO" rm -rf /tmp/sal
  docker exec "$CONTAINER_BANCO" mkdir -p /tmp/sal
  docker cp "$RAIZ/supabase" "$CONTAINER_BANCO:/tmp/sal/supabase"
  docker exec "$CONTAINER_BANCO" mkdir -p /tmp/sal/packages/dominio
  docker cp "$RAIZ/packages/dominio/src" "$CONTAINER_BANCO:/tmp/sal/packages/dominio/"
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
  portas) env | grep '^SUPABASE_' | sort ;;
  url) echo "postgresql://postgres:postgres@127.0.0.1:$SUPABASE_DB_PORT/postgres" ;;
  tipos) tipos ;;
  conferir-tipos) conferir_tipos ;;
  *)
    echo "uso: scripts/banco.sh subir|derrubar|testar|status|portas|url|tipos|conferir-tipos"
    exit 2
    ;;
esac
