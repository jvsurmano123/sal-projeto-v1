#!/usr/bin/env bash
# Cenários de concorrência (duas sessões ao mesmo tempo) sobre o banco clonado
# com dados comitados (dados_comitados.sql). Chamado pelo montar.sh:
#   concorrencia.sh <comando psql completo apontando para sal_dados>
set -uo pipefail
PSQLD=("$@")
SAIDA_DIR="$(mktemp -d /tmp/sal-conc-XXXXXX)"
trap 'rm -rf "$SAIDA_DIR"' EXIT

A1='aaaaaaaa-0000-0000-0000-000000000001'
FARM='fa000000-0000-0000-0000-000000000001'
Q1='d2000000-0000-0000-0000-000000000001'; Q2='d2000000-0000-0000-0000-000000000002'
Q3='d2000000-0000-0000-0000-000000000003'; Q4='d2000000-0000-0000-0000-000000000004'
BR1='b1000000-0000-0000-0000-000000000001'
COMO_A1="SELECT set_config('request.jwt.claims', '{\"sub\":\"$A1\",\"role\":\"authenticated\"}', false); SET ROLE authenticated;"
TOTAL=0

confere() {  # descrição, resultado (0 = ok), arquivos para mostrar se falhar
  local desc="$1" res="$2"; shift 2
  if [ "$res" = "0" ]; then
    echo "     OK: $desc"; TOTAL=$((TOTAL + 1))
  else
    echo "     FALHOU: $desc"; for f in "$@"; do echo "--- $f"; cat "$f"; done; exit 1
  fi
}
estado() { "${PSQLD[@]}" -At -c "$1"; }

# 1. Mesmo id de transferência enviado duas vezes ao mesmo tempo ──────────────
TR="executar_transferencia('71000000-0000-0000-0000-000000000001', '$Q2', 'parcial', 5, '[{\"pasture_destino_id\":\"$Q3\",\"quantidade\":5}]', NULL, 'Teste', '$FARM', NULL, NULL, NULL, NULL, NULL)"
"${PSQLD[@]}" -At > "$SAIDA_DIR/a1" 2>&1 <<SQL &
BEGIN;
$COMO_A1
SELECT 'A=' || $TR::text;
SELECT pg_sleep(2);
COMMIT;
SQL
sleep 0.5
"${PSQLD[@]}" -At > "$SAIDA_DIR/b1" 2>&1 <<SQL
$COMO_A1
SELECT 'B=' || $TR::text;
SQL
wait
OK=1
grep -q 'A=.*TRANSFERENCIA_CONCLUIDA' "$SAIDA_DIR/a1" \
  && grep 'B=' "$SAIDA_DIR/b1" | grep -q 'TRANSFERENCIA_JA_PROCESSADA' \
  && grep 'B=' "$SAIDA_DIR/b1" | grep -q '"success": true' \
  && [ "$(estado "SELECT (SELECT animal_count FROM lots WHERE id = '40400000-0000-0000-0000-000000000003') || '|' || (SELECT count(*) FROM transferencias WHERE id = '71000000-0000-0000-0000-000000000001')")" = "15|1" ] \
  && OK=0
confere "mesmo id em paralelo: o 2º recebe TRANSFERENCIA_JA_PROCESSADA (success:true) e a origem cai 20→15 uma vez só" $OK "$SAIDA_DIR/a1" "$SAIDA_DIR/b1"

# 2. Mesma chave de nascimento ao mesmo tempo ─────────────────────────────────
NA="registrar_nascimento('conc-nasc-1', '$FARM', '$Q4', current_date, '[{\"breed_id\":\"$BR1\",\"sex\":\"macho\",\"quantity\":2}]')"
"${PSQLD[@]}" -At > "$SAIDA_DIR/a2" 2>&1 <<SQL &
BEGIN;
$COMO_A1
SELECT 'A=' || $NA::text;
SELECT pg_sleep(2);
COMMIT;
SQL
sleep 0.5
"${PSQLD[@]}" -At > "$SAIDA_DIR/b2" 2>&1 <<SQL
$COMO_A1
SELECT 'B=' || $NA::text;
SQL
wait
OK=1
grep -q 'A=.*NASCIMENTO_REGISTRADO' "$SAIDA_DIR/a2" \
  && grep 'B=' "$SAIDA_DIR/b2" | grep -q 'IDEMPOTENT' \
  && grep 'B=' "$SAIDA_DIR/b2" | grep -q '"success": true' \
  && [ "$(estado "SELECT (SELECT animal_count FROM lots WHERE id = '40400000-0000-0000-0000-000000000001') || '|' || (SELECT count(*) FROM births WHERE idempotency_key = 'conc-nasc-1')")" = "5|1" ] \
  && OK=0
confere "mesma chave de nascimento em paralelo: o 2º recebe IDEMPOTENT e o lote sobe 3→5 uma vez só" $OK "$SAIDA_DIR/a2" "$SAIDA_DIR/b2"

# 3. Deadlock: A trava Q3 e depois Q1; a transferência B trava Q1 (origem) e depois Q3 (destino)
"${PSQLD[@]}" -At > "$SAIDA_DIR/a3" 2>&1 <<SQL &
BEGIN;
SET LOCAL deadlock_timeout = '30s';
SELECT 1 FROM lots WHERE pasture_id = '$Q3' AND arquivado_em IS NULL FOR UPDATE;
SELECT pg_sleep(1);
SELECT 1 FROM lots WHERE pasture_id = '$Q1' AND arquivado_em IS NULL FOR UPDATE;
SELECT 'A=fim';
COMMIT;
SQL
sleep 0.3
"${PSQLD[@]}" -At > "$SAIDA_DIR/b3" 2>&1 <<SQL
SET deadlock_timeout = '2s';
$COMO_A1
SELECT 'B=' || executar_transferencia('71000000-0000-0000-0000-000000000003', '$Q1', 'parcial', 2, '[{"pasture_destino_id":"$Q3","quantidade":2}]', NULL, 'Teste', '$FARM', NULL, NULL, NULL, NULL, NULL)::text;
SQL
wait
OK=1
grep 'B=' "$SAIDA_DIR/b3" | grep -q 'CONFLITO_TENTE_NOVAMENTE' \
  && grep -q 'A=fim' "$SAIDA_DIR/a3" \
  && [ "$(estado "SELECT (SELECT animal_count FROM lots WHERE id = '40400000-0000-0000-0000-000000000004') || '|' || (SELECT count(*) FROM transferencias WHERE id = '71000000-0000-0000-0000-000000000003')")" = "10|0" ] \
  && OK=0
confere "deadlock vira CONFLITO_TENTE_NOVAMENTE (success:false) e nada da transferência fica gravado" $OK "$SAIDA_DIR/a3" "$SAIDA_DIR/b3"

# 4. Duas reservas de consumo que juntas passam do limite de e-mail ───────────
estado "TRUNCATE central.consumo_de_servico" > /dev/null
"${PSQLD[@]}" -At > "$SAIDA_DIR/a4" 2>&1 <<SQL &
BEGIN;
SELECT 'A=' || r.liberado::text || '|' || coalesce(r.motivo, '') FROM central.reservar_consumo('email', 150) r;
SELECT pg_sleep(2);
COMMIT;
SQL
sleep 0.5
"${PSQLD[@]}" -At > "$SAIDA_DIR/b4" 2>&1 <<SQL
SELECT 'B=' || r.liberado::text || '|' || coalesce(r.motivo, '') FROM central.reservar_consumo('email', 100) r;
SQL
wait
OK=1
grep -q 'A=true|' "$SAIDA_DIR/a4" \
  && grep -q 'B=false|limite_diario' "$SAIDA_DIR/b4" \
  && [ "$(estado "SELECT coalesce(sum(quantidade), 0)::text FROM central.consumo_de_servico WHERE servico = 'email'")" = "150.00" ] \
  && OK=0
confere "duas reservas de e-mail em paralelo: só a que cabe no limite de 200 entra e a outra é barrada" $OK "$SAIDA_DIR/a4" "$SAIDA_DIR/b4"

echo "     OK: $TOTAL cenário(s) de concorrência passaram"
