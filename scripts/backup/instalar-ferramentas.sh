#!/usr/bin/env bash
set -euo pipefail

VERSAO_DO_POSTGRES="${VERSAO_DO_POSTGRES:-17}"

sudo apt-get update -qq
sudo apt-get install -y -qq age postgresql-common rsync >/dev/null
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y >/dev/null
sudo apt-get install -y -qq "postgresql-client-$VERSAO_DO_POSTGRES" >/dev/null

BINARIOS="/usr/lib/postgresql/$VERSAO_DO_POSTGRES/bin"
if [ -n "${GITHUB_PATH:-}" ]; then
  echo "$BINARIOS" >>"$GITHUB_PATH"
fi
"$BINARIOS/pg_dump" --version
"$BINARIOS/pg_restore" --version
age --version
