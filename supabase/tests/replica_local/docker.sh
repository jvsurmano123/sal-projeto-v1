#!/usr/bin/env bash
# Roda o montar.sh dentro de um container Postgres (padrão postgres:17, a mesma major
# de produção). Só precisa de Docker. É o que o job "banco" do CI executa.
#
# Uso:   supabase/tests/replica_local/docker.sh
# Variável: IMAGEM (padrão postgres:17).
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
SUPABASE="$(cd "$AQUI/../.." && pwd)"
IMAGEM="${IMAGEM:-postgres:17}"

# Copia supabase/ para dentro do container porque o initdb recusa root e o usuário
# postgres do container pode não ter leitura no checkout (umask restrita).
# O gosu (já vem na imagem) troca de usuário mantendo o PATH, de onde sai o PGBIN.
docker run --rm -v "$SUPABASE":/src:ro "$IMAGEM" bash -c '
  set -e
  mkdir /tmp/r && cp -r /src /tmp/r/supabase && chown -R postgres /tmp/r
  exec gosu postgres bash /tmp/r/supabase/tests/replica_local/montar.sh'
