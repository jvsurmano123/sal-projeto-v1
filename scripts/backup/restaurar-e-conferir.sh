#!/usr/bin/env bash
set -euo pipefail

PASTA_DOS_SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
ESQUEMAS="${ESQUEMAS_CONFERIDOS:-public central seguranca migracao auth}"
IDADE_MAXIMA_EM_DIAS="${IDADE_MAXIMA_EM_DIAS:-2}"
HOJE="$(TZ=America/Sao_Paulo date +%F)"

falhar() {
  echo "ERRO: $*" >&2
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    echo "- teste de restauração: falhou ($*)" >>"$GITHUB_STEP_SUMMARY"
  fi
  exit 1
}

[ -d "${PASTA_DA_COPIA:-}" ] || falhar "PASTA_DA_COPIA não é uma pasta."
[ -f "${AGE_IDENTIDADE_ARQUIVO:-}" ] || falhar "AGE_IDENTIDADE_ARQUIVO não é um arquivo."
[ -n "${DESTINO_URL:-}" ] || falhar "DESTINO_URL não definida."
[[ "$ESQUEMAS" =~ ^[a-z_][a-z0-9_]*(\ [a-z_][a-z0-9_]*)*$ ]] || falhar "ESQUEMAS_CONFERIDOS precisa ser uma lista de nomes separados por espaço."

[[ " $ESQUEMAS " == *" auth "* ]] || falhar "ESQUEMAS_CONFERIDOS precisa ter o auth, onde ficam os logins."
[[ "$IDADE_MAXIMA_EM_DIAS" =~ ^[0-9]{1,4}$ ]] || falhar "IDADE_MAXIMA_EM_DIAS precisa ser um número."
[[ "$DESTINO_URL" =~ ^postgres(ql)?://[^/?]+/[^/?]+$ ]] || falhar "DESTINO_URL precisa terminar no nome do banco."
DATA="$(basename "$PASTA_DA_COPIA")"
if ! [[ "$DATA" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || ! date -d "$DATA" +%F >/dev/null 2>&1; then
  falhar "a pasta da cópia precisa se chamar AAAA-MM-DD."
fi
[[ ! "$DATA" < "$(date -d "$HOJE -$IDADE_MAXIMA_EM_DIAS days" +%F)" ]] ||
  falhar "a cópia mais recente é de $DATA, mais velha que $IDADE_MAXIMA_EM_DIAS dia(s): o backup diário parou."

TEMPORARIA="$(mktemp -d)"
BANCO_DOS_LOGINS="conferencia_logins_$$_$RANDOM"
LOGINS_URL="${DESTINO_URL%/*}/$BANCO_DOS_LOGINS"
limpar() {
  psql "$DESTINO_URL" -X -q -c "DROP DATABASE IF EXISTS $BANCO_DOS_LOGINS" >/dev/null 2>&1 || true
  rm -rf "$TEMPORARIA"
}
trap limpar EXIT

[ -f "$PASTA_DA_COPIA/SHA256SUMS" ] || falhar "a cópia não tem o SHA256SUMS."
(cd "$PASTA_DA_COPIA" && sha256sum --quiet --strict -c SHA256SUMS >/dev/null 2>&1) || falhar "a soma de verificação da cópia não confere."
age -d -i "$AGE_IDENTIDADE_ARQUIVO" -o "$TEMPORARIA/banco.dump" "$PASTA_DA_COPIA/banco.dump.age" 2>/dev/null ||
  falhar "banco.dump.age não decifra com esta chave ou está corrompido."
age -d -i "$AGE_IDENTIDADE_ARQUIVO" -o "$TEMPORARIA/contagens.tsv" "$PASTA_DA_COPIA/contagens.tsv.age" 2>/dev/null ||
  falhar "contagens.tsv.age não decifra com esta chave ou está corrompido."
age -d -i "$AGE_IDENTIDADE_ARQUIVO" -o "$TEMPORARIA/storage.tar" "$PASTA_DA_COPIA/storage.tar.age" 2>/dev/null ||
  falhar "storage.tar.age não decifra com esta chave ou está corrompido."
tar -tf "$TEMPORARIA/storage.tar" >"$TEMPORARIA/storage.lista" 2>/dev/null || falhar "storage.tar não é um tar válido."
grep -qx './manifesto.json' "$TEMPORARIA/storage.lista" || falhar "storage.tar não tem o manifesto.json."
OBJETOS="$(grep -c '^\./objetos/.*[^/]$' "$TEMPORARIA/storage.lista" || true)"
ESPERADOS="$(tar -xOf "$TEMPORARIA/storage.tar" ./manifesto.json |
  node -e 'let t="";process.stdin.on("data",(d)=>(t+=d)).on("end",()=>{const m=JSON.parse(t);if(m.buckets.length===0)process.exit(1);console.log(m.buckets.reduce((s,b)=>s+b.copiados.length,0))})')" ||
  falhar "o manifesto.json do Storage não é legível ou não tem nenhum bucket."
[ "$OBJETOS" = "$ESPERADOS" ] || falhar "o Storage tem $OBJETOS objeto(s) e o manifesto pede $ESPERADOS."

LOGINS="$(awk -F '\t' '$1 == "auth.users" { print $2 }' "$TEMPORARIA/contagens.tsv")"
[ "${LOGINS:-0}" -gt 0 ] || falhar "a cópia não tem os logins (auth.users ausente ou vazia)."

psql "$DESTINO_URL" -X -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE $BANCO_DOS_LOGINS TEMPLATE template0" >/dev/null 2>&1 ||
  falhar "não criou o banco temporário dos logins."
psql "$LOGINS_URL" -X -q -v ON_ERROR_STOP=1 -c "CREATE SCHEMA auth" >/dev/null 2>&1 ||
  falhar "não abriu o banco temporário dos logins."
pg_restore --dbname="$LOGINS_URL" --no-owner --no-privileges --schema=auth "$TEMPORARIA/banco.dump" \
  >/dev/null 2>"$TEMPORARIA/logins.err" || true

ESQUEMAS_DOS_DADOS=()
for ESQUEMA in $ESQUEMAS; do
  [ "$ESQUEMA" = "auth" ] || ESQUEMAS_DOS_DADOS+=("$ESQUEMA")
done
[ "${#ESQUEMAS_DOS_DADOS[@]}" -gt 0 ] || falhar "ESQUEMAS_CONFERIDOS não tem nenhum esquema de dados além do auth."
for ESQUEMA in "${ESQUEMAS_DOS_DADOS[@]}"; do
  psql "$DESTINO_URL" -X -q -v ON_ERROR_STOP=1 -c "CREATE SCHEMA IF NOT EXISTS \"$ESQUEMA\"" >/dev/null 2>&1 ||
    falhar "não criou o esquema $ESQUEMA no Postgres temporário."
done
FILTRO=()
for ESQUEMA in "${ESQUEMAS_DOS_DADOS[@]}"; do
  FILTRO+=("--schema=$ESQUEMA")
done
pg_restore --dbname="$DESTINO_URL" --no-owner --no-privileges "${FILTRO[@]}" "$TEMPORARIA/banco.dump" \
  >/dev/null 2>"$TEMPORARIA/restauracao.err" || true
AVISOS="$({ grep -h '^pg_restore: error' "$TEMPORARIA/restauracao.err" "$TEMPORARIA/logins.err" || true; } | wc -l | tr -d ' ')"

psql "$DESTINO_URL" -X -q -At -v ON_ERROR_STOP=1 -v esquemas="${ESQUEMAS_DOS_DADOS[*]}" -f "$PASTA_DOS_SCRIPTS/contagens.sql" \
  >"$TEMPORARIA/restaurado.tsv" 2>/dev/null || falhar "não contou as tabelas restauradas."
psql "$LOGINS_URL" -X -q -At -v ON_ERROR_STOP=1 -v esquemas=auth -f "$PASTA_DOS_SCRIPTS/contagens.sql" \
  >>"$TEMPORARIA/restaurado.tsv" 2>/dev/null || falhar "não contou as tabelas dos logins restaurados."

read -r TABELAS IGUAIS DIFERENTES LINHAS < <(awk -F '\t' '
  FILENAME == ARGV[1] { restaurado[$1] = $2; next }
  { tabelas++; linhas += $2; if (($1 in restaurado) && restaurado[$1] == $2) iguais++; else diferentes++ }
  END { printf "%d %d %d %d\n", tabelas, iguais, diferentes, linhas }
' "$TEMPORARIA/restaurado.tsv" "$TEMPORARIA/contagens.tsv")

RESUMO=(
  "teste de restauração da cópia $(basename "$PASTA_DA_COPIA")"
  "tabelas conferidas: $TABELAS; iguais: $IGUAIS; diferentes: $DIFERENTES; linhas: $LINHAS"
  "logins restaurados: $LOGINS"
  "objetos do Storage no arquivo: $OBJETOS de $ESPERADOS; erros do pg_restore fora das tabelas: $AVISOS"
)
printf '%s\n' "${RESUMO[@]}"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  printf -- '- %s\n' "${RESUMO[@]}" >>"$GITHUB_STEP_SUMMARY"
fi
[ "$TABELAS" -gt 0 ] || falhar "a cópia não tem nenhuma tabela nos esquemas conferidos."
[ "$DIFERENTES" -eq 0 ] || falhar "$DIFERENTES tabela(s) com contagem diferente depois da restauração."
echo "ok: a cópia restaura e as contagens por tabela batem."
