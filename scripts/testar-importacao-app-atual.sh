#!/usr/bin/env bash
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
export BANCO_URL="${BANCO_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
export IMPORTACAO_AUTOR_EMAIL=consultor@maxima.test
FALHAS=0

if command -v psql >/dev/null; then
  PSQL=(psql)
else
  PSQL=(docker run --rm -i --network host postgres:17 psql)
fi

sql() {
  "${PSQL[@]}" "$BANCO_URL" -X -q -t -A -v ON_ERROR_STOP=1 -c "$1"
}

importar() {
  node "$RAIZ/scripts/importar-app-atual.mjs"
}

confere() {
  if [ "$2" == "$3" ]; then
    echo "ok   · $1"
  else
    echo "FALHOU · $1"
    echo "       esperado: $2"
    echo "       obtido:   $3"
    FALHAS=$((FALHAS + 1))
  fi
}

foto_do_public() {
  sql "SELECT md5(string_agg(t::text, '|' ORDER BY t::text)) FROM (
         SELECT f::text AS t FROM public.farms f UNION ALL SELECT r::text FROM public.retiros r
         UNION ALL SELECT p::text FROM public.pastures p) x"
}

foto_do_central() {
  sql "SELECT md5(string_agg(t, '|' ORDER BY t)) FROM (
         SELECT 'cliente:' || c::text AS t FROM central.cliente c
         UNION ALL SELECT 'fazenda:' || f::text FROM central.fazenda f
         UNION ALL SELECT 'retiro:' || r::text FROM central.retiro r
         UNION ALL SELECT 'pasto:' || p::text FROM central.pasto p
         UNION ALL SELECT 'parametro:' || pp::text FROM central.pasto_parametro pp
         UNION ALL SELECT 'de_para:' || d.id || d.tabela_origem || d.id_origem || d.tabela_destino || d.id_destino FROM migracao.de_para d
         UNION ALL SELECT 'revisao:' || rp::text FROM migracao.revisao_forrageira_pasto rp) x"
}

contagens_do_central() {
  sql "SELECT (SELECT count(*) FROM central.cliente) || '|' || (SELECT count(*) FROM central.fazenda) || '|' ||
              (SELECT count(*) FROM central.retiro) || '|' || (SELECT count(*) FROM central.pasto) || '|' ||
              (SELECT count(*) FROM migracao.de_para)"
}

if [ "$(sql 'SELECT count(*) FROM migracao.execucao')" != "0" ]; then
  echo "ERRO: este banco já recebeu uma importação. Monte um banco limpo: pnpm banco:testar, pnpm banco:semear e pnpm banco:semear-app-atual." >&2
  exit 1
fi

EXEMPLO=a7a10002-0000-4000-8000-000000000001
PASTO_MANGUEIRA=a7a10004-0000-4000-8000-000000000002
PASTO_BURITI=a7a10004-0000-4000-8000-000000000009
PASTO_DO_RIO=a7a10004-0000-4000-8000-000000000038
PUBLIC_ANTES="$(foto_do_public)"

SAIDA_1="$(importar)"

confere 'C1 · fazendas, retiros e pastos importados = origem' \
  "$(sql "SELECT (SELECT count(*) FROM public.farms) || '|' || (SELECT count(*) FROM public.retiros) || '|' || (SELECT count(*) FROM public.pastures)")" \
  "$(sql "SELECT count(*) FILTER (WHERE tabela_destino = 'fazenda') || '|' || count(*) FILTER (WHERE tabela_destino = 'retiro') || '|' || count(*) FILTER (WHERE tabela_destino = 'pasto') FROM migracao.de_para")"

confere 'D-833 · cada fazenda ganha um cliente provisório com o nome dela, sem CPF/CNPJ' \
  'Fazenda Exemplo|true||America/Sao_Paulo' \
  "$(sql "SELECT c.nome || '|' || c.provisorio || '|' || coalesce(c.cpf_cnpj, '') || '|' || f.fuso
          FROM migracao.de_para d JOIN central.fazenda f ON f.id = d.id_destino JOIN central.cliente c ON c.id = f.cliente_id
          WHERE d.tabela_origem = 'farms' AND d.tabela_destino = 'fazenda' AND d.id_origem = '$EXEMPLO'")"

confere 'spec 0004 §3.2 · total_area_ha vira area_oficial_ha e effective_area_pct ÷ 100 vira aee_fracao, com a forrageira do de-para' \
  'Mangueira|10.3600|0.9500|braquiarao' \
  "$(sql "SELECT p.nome || '|' || p.area_oficial_ha || '|' || pp.aee_fracao || '|' || fo.codigo
          FROM migracao.de_para d JOIN central.pasto p ON p.id = d.id_destino
          JOIN central.pasto_parametro pp ON pp.pasto_id = p.id AND pp.ativo JOIN central.forrageira fo ON fo.id = pp.forrageira_id
          WHERE d.tabela_destino = 'pasto' AND d.id_origem = '$PASTO_MANGUEIRA'")"

confere 'D-830 · pasto sem forrageira mapeada vai para revisao_forrageira_pasto, pendente e sem parâmetro' \
  '1|pendente|0' \
  "$(sql "SELECT count(*) || '|' || CASE WHEN bool_and(revisor_id IS NULL AND forrageira_codigo IS NULL) THEN 'pendente' ELSE 'revisada' END
          || '|' || (SELECT count(*) FROM migracao.de_para d JOIN central.pasto_parametro pp ON pp.pasto_id = d.id_destino
                     WHERE d.tabela_destino = 'pasto' AND d.id_origem = '$PASTO_BURITI')
          FROM migracao.revisao_forrageira_pasto WHERE pasto_origem_id = '$PASTO_BURITI'")"

confere 'D-043 · pasto sem AEE na origem também vai para revisão, com a forrageira sugerida e sem AEE inventada' \
  'braquiarao|' \
  "$(sql "SELECT forrageira_codigo || '|' || coalesce(aee_fracao::text, '') FROM migracao.revisao_forrageira_pasto WHERE pasto_origem_id = '$PASTO_DO_RIO'")"

confere 'ENG-112 · a saída do importador não traz nome nem e-mail' \
  '0' \
  "$(printf '%s' "$SAIDA_1" | grep -c -E 'Fazenda Exemplo|Boa Vista|@' || true)"

CONTAGENS_1="$(contagens_do_central)"
FAZENDA_EXEMPLO="$(sql "SELECT id_destino FROM migracao.de_para WHERE tabela_destino = 'fazenda' AND id_origem = '$EXEMPLO'")"
CONSULTOR="$(sql "SELECT id FROM central.usuario WHERE email = 'consultor@maxima.test'")"

sql "UPDATE central.fazenda SET fuso = 'America/Cuiaba' WHERE id = '$FAZENDA_EXEMPLO';
     UPDATE central.pasto_parametro SET ativo = false
       WHERE pasto_id = (SELECT id_destino FROM migracao.de_para WHERE tabela_destino = 'pasto' AND id_origem = '$PASTO_MANGUEIRA');
     INSERT INTO central.pasto_parametro (id, fazenda_id, pasto_id, forrageira_id, aee_fracao, producao_potencial_kg_ms_ha, justificativa, autor_id)
       SELECT gen_random_uuid(), p.fazenda_id, p.id, (SELECT id FROM central.forrageira WHERE codigo = 'mombaca' LIMIT 1), 0.7, 9000,
              'Medição de campo do consultor', '$CONSULTOR'
       FROM migracao.de_para d JOIN central.pasto p ON p.id = d.id_destino
       WHERE d.tabela_destino = 'pasto' AND d.id_origem = '$PASTO_MANGUEIRA';
     UPDATE migracao.revisao_forrageira_pasto SET forrageira_codigo = 'decumbens', aee_fracao = 0.8, revisor_id = '$CONSULTOR', revisado_em = now()
       WHERE pasto_origem_id = '$PASTO_BURITI';" >/dev/null

importar >/dev/null

confere 'C10 · a segunda rodada não muda as contagens nem os ids' "$CONTAGENS_1" "$(contagens_do_central)"

confere 'ajuste do consultor (forrageira, AEE e produção) não é sobrescrito' \
  '1|mombaca|0.7000|9000.00' \
  "$(sql "SELECT count(*) FILTER (WHERE pp.ativo) || '|' || max(fo.codigo) FILTER (WHERE pp.ativo) || '|' ||
                 max(pp.aee_fracao) FILTER (WHERE pp.ativo) || '|' || max(pp.producao_potencial_kg_ms_ha) FILTER (WHERE pp.ativo)
          FROM migracao.de_para d JOIN central.pasto_parametro pp ON pp.pasto_id = d.id_destino
          JOIN central.forrageira fo ON fo.id = pp.forrageira_id
          WHERE d.tabela_destino = 'pasto' AND d.id_origem = '$PASTO_MANGUEIRA'")"

confere 'fuso revisado pelo consultor não é sobrescrito' \
  'America/Cuiaba' "$(sql "SELECT fuso FROM central.fazenda WHERE id = '$FAZENDA_EXEMPLO'")"

confere 'D-830 · a revisão do consultor é reaplicada: o pasto revisado ganha o parâmetro' \
  'decumbens|0.8000' \
  "$(sql "SELECT fo.codigo || '|' || pp.aee_fracao FROM migracao.de_para d
          JOIN central.pasto_parametro pp ON pp.pasto_id = d.id_destino AND pp.ativo JOIN central.forrageira fo ON fo.id = pp.forrageira_id
          WHERE d.tabela_destino = 'pasto' AND d.id_origem = '$PASTO_BURITI'")"

FOTO_2="$(foto_do_central)"
importar >/dev/null
confere 'C10 · rodar de novo não muda nenhuma linha nem id' "$FOTO_2" "$(foto_do_central)"

confere 'nunca escreve no public' "$PUBLIC_ANTES" "$(foto_do_public)"

confere 'cada rodada fica registrada em migracao.execucao, concluída e com as contagens' \
  '3|3|local' \
  "$(sql "SELECT count(*) || '|' || count(*) FILTER (WHERE situacao = 'concluida' AND contagens ? 'criados') || '|' || max(ambiente) FROM migracao.execucao")"

if [ "$FALHAS" -gt 0 ]; then
  echo "FALHOU: $FALHAS conferência(s) da importação"
  exit 1
fi
echo "ok: todas as conferências da importação passaram"
