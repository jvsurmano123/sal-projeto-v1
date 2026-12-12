#!/usr/bin/env bash
set -euo pipefail

PASTA_DOS_SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
ESQUEMAS="${ESQUEMAS_CONFERIDOS:-public central seguranca migracao}"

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

TEMPORARIA="$(mktemp -d)"
trap 'rm -rf "$TEMPORARIA"' EXIT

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
  node -e 'let t="";process.stdin.on("data",(d)=>(t+=d)).on("end",()=>{const m=JSON.parse(t);console.log(m.buckets.reduce((s,b)=>s+b.copiados.length,0))})')" ||
  falhar "o manifesto.json do Storage não é legível."
[ "$OBJETOS" = "$ESPERADOS" ] || falhar "o Storage tem $OBJETOS objeto(s) e o manifesto pede $ESPERADOS."

for ESQUEMA in $ESQUEMAS; do
  psql "$DESTINO_URL" -X -q -v ON_ERROR_STOP=1 -c "CREATE SCHEMA IF NOT EXISTS \"$ESQUEMA\"" >/dev/null 2>&1 ||
    falhar "não criou o esquema $ESQUEMA no Postgres temporário."
done
FILTRO=()
for ESQUEMA in $ESQUEMAS; do
  FILTRO+=("--schema=$ESQUEMA")
done
pg_restore --dbname="$DESTINO_URL" --no-owner --no-privileges "${FILTRO[@]}" "$TEMPORARIA/banco.dump" \
  >/dev/null 2>"$TEMPORARIA/restauracao.err" || true
AVISOS="$(grep -c '^pg_restore: error' "$TEMPORARIA/restauracao.err" || true)"

psql "$DESTINO_URL" -X -q -At -v ON_ERROR_STOP=1 -v esquemas="$ESQUEMAS" -f "$PASTA_DOS_SCRIPTS/contagens.sql" \
  >"$TEMPORARIA/restaurado.tsv" 2>/dev/null || falhar "não contou as tabelas restauradas."

read -r TABELAS IGUAIS DIFERENTES LINHAS < <(awk -F '\t' '
  FILENAME == ARGV[1] { restaurado[$1] = $2; next }
  { tabelas++; linhas += $2; if (($1 in restaurado) && restaurado[$1] == $2) iguais++; else diferentes++ }
  END { printf "%d %d %d %d\n", tabelas, iguais, diferentes, linhas }
' "$TEMPORARIA/restaurado.tsv" "$TEMPORARIA/contagens.tsv")

RESUMO=(
  "teste de restauração da cópia $(basename "$PASTA_DA_COPIA")"
  "tabelas conferidas: $TABELAS; iguais: $IGUAIS; diferentes: $DIFERENTES; linhas: $LINHAS"
  "objetos do Storage no arquivo: $OBJETOS de $ESPERADOS; erros do pg_restore fora das tabelas: $AVISOS"
)
printf '%s\n' "${RESUMO[@]}"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  printf -- '- %s\n' "${RESUMO[@]}" >>"$GITHUB_STEP_SUMMARY"
fi
[ "$TABELAS" -gt 0 ] || falhar "a cópia não tem nenhuma tabela nos esquemas conferidos."
[ "$DIFERENTES" -eq 0 ] || falhar "$DIFERENTES tabela(s) com contagem diferente depois da restauração."
echo "ok: a cópia restaura e as contagens por tabela batem."
