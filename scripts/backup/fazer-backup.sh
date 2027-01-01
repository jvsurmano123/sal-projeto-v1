#!/usr/bin/env bash
set -euo pipefail

PASTA_DOS_SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
ESQUEMAS="${ESQUEMAS_CONFERIDOS:-public central seguranca migracao auth}"
DATA="${DATA_DA_COPIA:-$(TZ=America/Sao_Paulo date +%F)}"

falhar() {
  echo "ERRO: $*" >&2
  exit 1
}

[ -n "${BANCO_URL:-}" ] || falhar "BANCO_URL não definida."
[ -n "${PASTA_DAS_COPIAS:-}" ] || falhar "PASTA_DAS_COPIAS não definida."
[ -n "${PASTA_DO_STORAGE:-}" ] || falhar "PASTA_DO_STORAGE não definida."
[[ "${AGE_DESTINATARIO:-}" =~ ^age1[02-9ac-hj-np-z]{58}$ ]] || falhar "AGE_DESTINATARIO não é uma chave pública age (age1…)."
[[ "$DATA" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || falhar "DATA_DA_COPIA precisa ser AAAA-MM-DD."
[[ "$ESQUEMAS" =~ ^[a-z_][a-z0-9_]*(\ [a-z_][a-z0-9_]*)*$ ]] || falhar "ESQUEMAS_CONFERIDOS precisa ser uma lista de nomes separados por espaço."
[ -f "$PASTA_DO_STORAGE/manifesto.json" ] || falhar "a pasta do Storage não tem o manifesto.json."

SAIDA="$PASTA_DAS_COPIAS/$DATA"
[ ! -e "$SAIDA" ] || falhar "a cópia de $DATA já existe nesta máquina."
mkdir -p "$SAIDA"
chmod 700 "$SAIDA"
TEMPORARIA="$(mktemp -d)"
trap 'rm -rf "$TEMPORARIA"' EXIT

coproc PSQL { psql "$BANCO_URL" -X -q -At -v ON_ERROR_STOP=1 -v esquemas="$ESQUEMAS" 2>"$TEMPORARIA/psql.err"; }
PID_DO_PSQL="$PSQL_PID"
exec {SAIDA_DO_PSQL}<&"${PSQL[0]}" {ENTRADA_DO_PSQL}>&"${PSQL[1]}"
printf '%s\n' 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;' 'SELECT pg_export_snapshot();' >&"$ENTRADA_DO_PSQL"
IFS= read -r -t 120 FOTO <&"$SAIDA_DO_PSQL" || falhar "não abriu a transação de leitura no banco."
[[ "$FOTO" =~ ^[0-9A-Fa-f-]+$ ]] || falhar "o banco não devolveu a foto (snapshot) da transação."
printf '\\o %s\n\\i %s\n\\o\n\\echo FIM\n' "$TEMPORARIA/contagens.tsv" "$PASTA_DOS_SCRIPTS/contagens.sql" >&"$ENTRADA_DO_PSQL"
IFS= read -r -t 1800 FIM <&"$SAIDA_DO_PSQL" || falhar "as contagens por tabela não terminaram."
[ "$FIM" = "FIM" ] || falhar "as contagens por tabela falharam."
[ -s "$TEMPORARIA/contagens.tsv" ] || falhar "o banco não tem nenhuma tabela nos esquemas conferidos."
LOGINS="$(awk -F '\t' '$1 == "auth.users" { print $2 }' "$TEMPORARIA/contagens.tsv")"
[ "${LOGINS:-0}" -gt 0 ] || falhar "a cópia sairia sem os logins (auth.users ausente ou vazia)."

pg_dump "$BANCO_URL" --format=custom --no-password --snapshot="$FOTO" | age -r "$AGE_DESTINATARIO" -o "$SAIDA/banco.dump.age"
printf '%s\n' 'COMMIT;' '\q' >&"$ENTRADA_DO_PSQL"
exec {ENTRADA_DO_PSQL}>&-
wait "$PID_DO_PSQL" || falhar "a transação de leitura não fechou."
exec {SAIDA_DO_PSQL}<&-

age -r "$AGE_DESTINATARIO" -o "$SAIDA/contagens.tsv.age" "$TEMPORARIA/contagens.tsv"
tar -C "$PASTA_DO_STORAGE" -cf - . | age -r "$AGE_DESTINATARIO" -o "$SAIDA/storage.tar.age"
ARQUIVOS=(banco.dump.age contagens.tsv.age storage.tar.age)
if node -e 'process.exit(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).completa === true ? 0 : 1)' \
  "$PASTA_DO_STORAGE/manifesto.json"; then
  : >"$SAIDA/STORAGE_COMPLETO"
  ARQUIVOS+=(STORAGE_COMPLETO)
fi
(cd "$SAIDA" && sha256sum "${ARQUIVOS[@]}" >SHA256SUMS)

TABELAS="$(wc -l <"$TEMPORARIA/contagens.tsv" | tr -d ' ')"
LINHAS="$(awk -F '\t' '{ total += $2 } END { printf "%d", total }' "$TEMPORARIA/contagens.tsv")"
OBJETOS="$(tar -C "$PASTA_DO_STORAGE" -cf - . | tar -tf - | grep -c '^\./objetos/.*[^/]$' || true)"
RESUMO=(
  "cópia $DATA"
  "logins: $LOGINS"
  "banco: $(stat -c %s "$SAIDA/banco.dump.age") bytes cifrados; $TABELAS tabela(s) e $LINHAS linha(s) nos esquemas conferidos"
  "storage: $(stat -c %s "$SAIDA/storage.tar.age") bytes cifrados; $OBJETOS objeto(s) nesta cópia$([ -e "$SAIDA/STORAGE_COMPLETO" ] && echo ' (completa)')"
)
printf '%s\n' "${RESUMO[@]}"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  printf -- '- %s\n' "${RESUMO[@]}" >>"$GITHUB_STEP_SUMMARY"
fi
