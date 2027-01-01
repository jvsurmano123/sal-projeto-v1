#!/usr/bin/env bash
set -euo pipefail

PASTA_DOS_SCRIPTS="$(cd "$(dirname "$0")" && pwd)"
SERVIDOR="${BANCO_DE_TESTE_URL:?BANCO_DE_TESTE_URL aponta para um Postgres descartável, ex.: postgresql://postgres:postgres@127.0.0.1:5432}"
SENTINELA="SENTINELA-DADO-FALSO-$$-$RANDOM"
SUFIXO="$$_$RANDOM"
ORIGEM="backup_origem_$SUFIXO"
DESTINO="backup_destino_$SUFIXO"
DESTINO_2="backup_destino_2_$SUFIXO"
DESTINO_3="backup_destino_3_$SUFIXO"
RAIZ="$(mktemp -d)"
LOGS="$RAIZ/logs"
mkdir -p "$LOGS"

limpar() {
  for BANCO in "$ORIGEM" "$DESTINO" "$DESTINO_2" "$DESTINO_3"; do
    psql "$SERVIDOR/postgres" -X -q -c "DROP DATABASE IF EXISTS $BANCO" >/dev/null 2>&1 || true
  done
  rm -rf "$RAIZ"
}
trap limpar EXIT

falhou() {
  echo "FALHOU: $*" >&2
  exit 1
}

passou() {
  echo "ok: $*"
}

for BANCO in "$ORIGEM" "$DESTINO" "$DESTINO_2" "$DESTINO_3"; do
  psql "$SERVIDOR/postgres" -X -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE $BANCO" >/dev/null
done
psql "$SERVIDOR/$ORIGEM" -X -q -v ON_ERROR_STOP=1 >/dev/null <<SQL
CREATE SCHEMA central;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id bigint PRIMARY KEY, email text NOT NULL);
CREATE TABLE auth.identities (id bigint PRIMARY KEY, user_id bigint NOT NULL REFERENCES auth.users (id));
CREATE SCHEMA fora_da_conferencia;
CREATE TABLE central.fazenda (id bigint PRIMARY KEY, nome text NOT NULL);
CREATE TABLE central.lote (id bigint PRIMARY KEY, fazenda_id bigint REFERENCES central.fazenda (id), observacao text);
CREATE TABLE public.vazia (id bigint);
CREATE TABLE fora_da_conferencia.registro (id bigint);
INSERT INTO auth.users SELECT g, '$SENTINELA' || g FROM generate_series(1, 11) g;
INSERT INTO auth.identities SELECT g, g FROM generate_series(1, 11) g;
INSERT INTO central.fazenda SELECT g, 'Fazenda $SENTINELA ' || g FROM generate_series(1, 7) g;
INSERT INTO central.lote SELECT g, 1 + g % 7, '$SENTINELA' FROM generate_series(1, 250) g;
INSERT INTO fora_da_conferencia.registro SELECT g FROM generate_series(1, 3) g;
SQL

age-keygen -o "$RAIZ/chave-do-dono.txt" 2>/dev/null
age-keygen -o "$RAIZ/outra-chave.txt" 2>/dev/null
DESTINATARIO="$(age-keygen -y "$RAIZ/chave-do-dono.txt")"

mkdir -p "$RAIZ/storage/objetos/campo-fotos/fazenda-1"
printf '%s' "$SENTINELA" >"$RAIZ/storage/objetos/campo-fotos/fazenda-1/foto.jpg"
printf '%s' "$SENTINELA" >"$RAIZ/storage/objetos/campo-fotos/fazenda-1/outra.jpg"
mkdir -p "$RAIZ/storage/objetos/marca"
printf '%s' "$SENTINELA" >"$RAIZ/storage/objetos/marca/logo.png"
printf '{"completa":true,"buckets":[{"bucket":"campo-fotos","publico":false,"objetos":[],"copiados":["fazenda-1/foto.jpg","fazenda-1/outra.jpg"]},{"bucket":"marca","publico":true,"objetos":[],"copiados":["logo.png"]}]}' \
  >"$RAIZ/storage/manifesto.json"

HOJE="$(TZ=America/Sao_Paulo date +%F)"
BANCO_URL="$SERVIDOR/$ORIGEM" AGE_DESTINATARIO="$DESTINATARIO" PASTA_DAS_COPIAS="$RAIZ/runner" \
  PASTA_DO_STORAGE="$RAIZ/storage" ESQUEMAS_CONFERIDOS="public central auth" \
  bash "$PASTA_DOS_SCRIPTS/fazer-backup.sh" >"$LOGS/backup.log" 2>&1 || {
  cat "$LOGS/backup.log" >&2
  falhou "o backup não terminou"
}
COPIA="$RAIZ/runner/$HOJE"
for ARQUIVO in banco.dump.age contagens.tsv.age storage.tar.age SHA256SUMS STORAGE_COMPLETO; do
  [ -e "$COPIA/$ARQUIVO" ] || falhou "o backup não gerou $ARQUIVO"
done
for ARQUIVO in banco.dump.age contagens.tsv.age storage.tar.age SHA256SUMS; do
  [ -s "$COPIA/$ARQUIVO" ] || falhou "o backup não gerou $ARQUIVO"
done
grep -q "5 tabela(s) e 279 linha(s)" "$LOGS/backup.log" || falhou "o resumo do backup não traz os totais esperados"
grep -q "3 objeto(s)" "$LOGS/backup.log" || falhou "o resumo do backup não traz o total de objetos"
passou "o backup gera os três arquivos .age e o SHA256SUMS, com totais no log"

for ARQUIVO in banco.dump.age contagens.tsv.age storage.tar.age; do
  head -c 22 "$COPIA/$ARQUIVO" | grep -q '^age-encryption.org/v1' || falhou "$ARQUIVO não está no formato age"
  if grep -aq "$SENTINELA" "$COPIA/$ARQUIVO"; then falhou "$ARQUIVO tem dado em claro"; fi
  if age -d -i "$RAIZ/outra-chave.txt" -o /dev/null "$COPIA/$ARQUIVO" 2>/dev/null; then
    falhou "$ARQUIVO abriu com uma chave que não é a do dono"
  fi
done
passou "os arquivos .age não abrem sem a chave privada do dono e não têm dado em claro"

mkdir -p "$RAIZ/vps/entrada" "$RAIZ/vps/copias"
for DIAS in $(seq 1 45); do
  mkdir -p "$RAIZ/vps/copias/$(date -d "$HOJE -$((DIAS * 10)) days" +%F)"
done
ESPERADAS="$(
  (
    ls "$RAIZ/vps/copias"
    echo "$HOJE"
  ) | node --input-type=module -e "
    import { escolherCopias } from '$PASTA_DOS_SCRIPTS/rotacionar-backups.mjs';
    let texto = '';
    process.stdin.on('data', (parte) => (texto += parte));
    process.stdin.on('end', () => console.log(escolherCopias(texto.split('\n').filter(Boolean)).manter.length));
  "
)"
cp -r "$COPIA" "$RAIZ/vps/entrada/"
mkdir -p "$RAIZ/vps/entrada/2020-01-01"
cp "$COPIA"/* "$RAIZ/vps/entrada/2020-01-01/"
ONTEM="$(date -d "$HOJE -1 day" +%F)"
mkdir -p "$RAIZ/vps/entrada/$ONTEM"
cp "$COPIA"/* "$RAIZ/vps/entrada/$ONTEM/"
rm "$RAIZ/vps/entrada/$ONTEM/banco.dump.age"
ln -s /etc/hostname "$RAIZ/vps/entrada/$ONTEM/banco.dump.age"
ln -s "$RAIZ/vps/copias" "$RAIZ/vps/entrada/$(date -d "$HOJE +1 day" +%F)"
if bash "$PASTA_DOS_SCRIPTS/guardar-e-rotacionar.sh" "$RAIZ/vps/entrada" "$RAIZ/vps/copias" >"$LOGS/vps.log" 2>&1; then
  falhou "a VPS aceitou uma cópia com data antiga, que poderia sobrescrever uma cópia guardada"
fi
grep -q "recusada: 2020-01-01" "$LOGS/vps.log" || falhou "a VPS não explicou a recusa da cópia antiga"
grep -q "recusada: $ONTEM (tem link" "$LOGS/vps.log" || falhou "a VPS não recusou a cópia com link simbólico"
grep -q "não é uma pasta comum" "$LOGS/vps.log" || falhou "a VPS não recusou a entrada que é um link para pasta"
[ -e "$RAIZ/vps/copias/$HOJE/STORAGE_COMPLETO" ] || falhou "a VPS perdeu a marca de cópia completa"
[ -d "$RAIZ/vps/copias/$HOJE" ] || falhou "a VPS não guardou a cópia de hoje"
[ ! -e "$RAIZ/vps/entrada/$HOJE" ] || falhou "a cópia de hoje ficou na entrada"
(cd "$RAIZ/vps/copias/$HOJE" && sha256sum --quiet -c SHA256SUMS) || falhou "a cópia guardada não confere com o SHA256SUMS"
GUARDADAS="$(find "$RAIZ/vps/copias" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')"
[ "$GUARDADAS" = "$ESPERADAS" ] || falhou "a rotação deixou $GUARDADAS cópia(s) e a regra pede $ESPERADAS"
[ "$GUARDADAS" -lt 46 ] || falhou "a rotação não apagou as cópias antigas"
passou "a VPS guarda a cópia de hoje, recusa data antiga e a rotação deixa as $GUARDADAS cópia(s) da regra"
cp -r "$COPIA" "$RAIZ/vps/entrada/"
printf 'outra' >"$RAIZ/vps/entrada/$HOJE/storage.tar.age"
(cd "$RAIZ/vps/entrada/$HOJE" && sha256sum banco.dump.age contagens.tsv.age storage.tar.age STORAGE_COMPLETO >SHA256SUMS)
bash "$PASTA_DOS_SCRIPTS/guardar-e-rotacionar.sh" "$RAIZ/vps/entrada" "$RAIZ/vps/copias" >"$LOGS/vps-2.log" 2>&1 || true
grep -q "recusada: $HOJE (já existe" "$LOGS/vps-2.log" || falhou "a VPS deixou substituir uma cópia já guardada"
cmp -s "$COPIA/storage.tar.age" "$RAIZ/vps/copias/$HOJE/storage.tar.age" || falhou "a cópia guardada foi alterada"
passou "a VPS recusa link simbólico e nunca substitui uma cópia já guardada"

DESTINO_URL="$SERVIDOR/$DESTINO" PASTA_DA_COPIA="$RAIZ/vps/copias/$HOJE" AGE_IDENTIDADE_ARQUIVO="$RAIZ/chave-do-dono.txt" \
  ESQUEMAS_CONFERIDOS="public central auth" bash "$PASTA_DOS_SCRIPTS/restaurar-e-conferir.sh" >"$LOGS/restauracao.log" 2>&1 || {
  cat "$LOGS/restauracao.log" >&2
  falhou "a restauração da cópia boa falhou"
}
grep -q "tabelas conferidas: 5; iguais: 5; diferentes: 0; linhas: 279" "$LOGS/restauracao.log" ||
  falhou "a restauração não conferiu as contagens por tabela"
grep -q "objetos do Storage no arquivo: 3 de 3" "$LOGS/restauracao.log" || falhou "a restauração não conferiu o Storage"
grep -q "logins restaurados: 11" "$LOGS/restauracao.log" || falhou "a restauração não conferiu os logins"
SOBRAS="$(psql "$SERVIDOR/postgres" -X -At -c "SELECT count(*) FROM pg_database WHERE datname LIKE 'conferencia_logins_%'")"
[ "$SOBRAS" = "0" ] || falhou "a restauração deixou o banco temporário dos logins"
passou "a cópia boa restaura num Postgres vazio, com os logins, e as contagens por tabela batem"

ANTIGA="$RAIZ/antiga/$(date -d "$HOJE -3 days" +%F)"
mkdir -p "$RAIZ/antiga"
cp -r "$RAIZ/vps/copias/$HOJE" "$ANTIGA"
if DESTINO_URL="$SERVIDOR/$DESTINO_2" PASTA_DA_COPIA="$ANTIGA" AGE_IDENTIDADE_ARQUIVO="$RAIZ/chave-do-dono.txt" \
  ESQUEMAS_CONFERIDOS="public central auth" bash "$PASTA_DOS_SCRIPTS/restaurar-e-conferir.sh" >"$LOGS/antiga.log" 2>&1; then
  falhou "a restauração passou com uma cópia de três dias atrás"
fi
grep -q "o backup diário parou" "$LOGS/antiga.log" || falhou "a restauração não disse que a cópia é antiga"
passou "a restauração falha quando a cópia mais recente é antiga"

SEM_LOGINS="$RAIZ/sem-logins/$HOJE"
mkdir -p "$RAIZ/sem-logins"
cp -r "$RAIZ/vps/copias/$HOJE" "$SEM_LOGINS"
printf 'central.fazenda\t7\n' | age -r "$DESTINATARIO" -o "$SEM_LOGINS/contagens.tsv.age"
(cd "$SEM_LOGINS" && sha256sum banco.dump.age contagens.tsv.age storage.tar.age >SHA256SUMS)
if DESTINO_URL="$SERVIDOR/$DESTINO_2" PASTA_DA_COPIA="$SEM_LOGINS" AGE_IDENTIDADE_ARQUIVO="$RAIZ/chave-do-dono.txt" \
  ESQUEMAS_CONFERIDOS="public central auth" bash "$PASTA_DOS_SCRIPTS/restaurar-e-conferir.sh" >"$LOGS/sem-logins.log" 2>&1; then
  falhou "a restauração passou com uma cópia sem os logins"
fi
grep -q "a cópia não tem os logins" "$LOGS/sem-logins.log" || falhou "a restauração não apontou a falta dos logins"
if BANCO_URL="$SERVIDOR/$DESTINO_2" AGE_DESTINATARIO="$DESTINATARIO" PASTA_DAS_COPIAS="$RAIZ/runner-vazio" \
  PASTA_DO_STORAGE="$RAIZ/storage" ESQUEMAS_CONFERIDOS="public central auth" \
  bash "$PASTA_DOS_SCRIPTS/fazer-backup.sh" >"$LOGS/vazio.log" 2>&1; then
  falhou "o backup de um banco vazio passou"
fi
[ -z "$(find "$RAIZ/runner-vazio" -name SHA256SUMS -print -quit)" ] || falhou "o backup de um banco vazio foi fechado com SHA256SUMS"
passou "cópia sem logins e banco vazio falham com o motivo"

if DESTINO_URL="$SERVIDOR/$DESTINO_2" PASTA_DA_COPIA="$RAIZ/vps/copias/$HOJE" AGE_IDENTIDADE_ARQUIVO="$RAIZ/outra-chave.txt" \
  ESQUEMAS_CONFERIDOS="public central auth" bash "$PASTA_DOS_SCRIPTS/restaurar-e-conferir.sh" >"$LOGS/chave-errada.log" 2>&1; then
  falhou "a restauração passou com a chave errada"
fi
passou "a restauração falha com uma chave que não é a do dono"

CORROMPIDA="$RAIZ/corrompida/$HOJE"
mkdir -p "$RAIZ/corrompida"
cp -r "$RAIZ/vps/copias/$HOJE" "$CORROMPIDA"
TAMANHO="$(stat -c %s "$CORROMPIDA/banco.dump.age")"
printf '\x00\xff\x00\xff' | dd of="$CORROMPIDA/banco.dump.age" bs=1 seek=$((TAMANHO / 2)) conv=notrunc status=none
if DESTINO_URL="$SERVIDOR/$DESTINO_2" PASTA_DA_COPIA="$CORROMPIDA" AGE_IDENTIDADE_ARQUIVO="$RAIZ/chave-do-dono.txt" \
  ESQUEMAS_CONFERIDOS="public central auth" bash "$PASTA_DOS_SCRIPTS/restaurar-e-conferir.sh" >"$LOGS/corrompida.log" 2>&1; then
  falhou "a restauração passou com o arquivo corrompido"
fi
grep -q "soma de verificação" "$LOGS/corrompida.log" || falhou "a corrupção não foi apontada pela soma de verificação"
(cd "$CORROMPIDA" && sha256sum banco.dump.age contagens.tsv.age storage.tar.age >SHA256SUMS)
if DESTINO_URL="$SERVIDOR/$DESTINO_3" PASTA_DA_COPIA="$CORROMPIDA" AGE_IDENTIDADE_ARQUIVO="$RAIZ/chave-do-dono.txt" \
  ESQUEMAS_CONFERIDOS="public central auth" bash "$PASTA_DOS_SCRIPTS/restaurar-e-conferir.sh" >"$LOGS/corrompida-2.log" 2>&1; then
  falhou "a restauração passou com o arquivo corrompido e a soma refeita"
fi
grep -q "banco.dump.age não decifra" "$LOGS/corrompida-2.log" || falhou "o age não recusou o arquivo corrompido"
passou "a restauração falha com o arquivo corrompido, pela soma e pela autenticação do age"

if grep -rq "$SENTINELA" "$LOGS"; then
  falhou "algum log tem dado do banco ou do Storage"
fi
passou "nenhum log tem dado do banco ou do Storage, só tamanhos e totais"
