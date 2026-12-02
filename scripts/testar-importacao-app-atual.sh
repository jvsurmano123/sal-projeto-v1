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
         UNION ALL SELECT p::text FROM public.pastures p UNION ALL SELECT l::text FROM public.lots l) x"
}

foto_do_central() {
  sql "SELECT md5(string_agg(t, '|' ORDER BY t)) FROM (
         SELECT 'cliente:' || c::text AS t FROM central.cliente c
         UNION ALL SELECT 'fazenda:' || f::text FROM central.fazenda f
         UNION ALL SELECT 'retiro:' || r::text FROM central.retiro r
         UNION ALL SELECT 'pasto:' || p::text FROM central.pasto p
         UNION ALL SELECT 'parametro:' || pp::text FROM central.pasto_parametro pp
         UNION ALL SELECT 'de_para:' || d.id || d.tabela_origem || d.id_origem || d.tabela_destino || d.id_destino FROM migracao.de_para d
         UNION ALL SELECT 'revisao:' || rp::text FROM migracao.revisao_forrageira_pasto rp
         UNION ALL SELECT 'lote:' || l::text FROM central.lote l
         UNION ALL SELECT 'composicao:' || c::text FROM central.lote_composicao c
         UNION ALL SELECT 'evento:' || e.id || e.tipo || e.payload::text FROM central.evento e
         UNION ALL SELECT 'revisao_lote:' || rl::text FROM migracao.revisao_categoria_lote rl) x"
}

contagens_do_central() {
  sql "SELECT (SELECT count(*) FROM central.cliente) || '|' || (SELECT count(*) FROM central.fazenda) || '|' ||
              (SELECT count(*) FROM central.retiro) || '|' || (SELECT count(*) FROM central.pasto) || '|' ||
              (SELECT count(*) FROM migracao.de_para) || '|' || (SELECT count(*) FROM central.lote) || '|' ||
              (SELECT count(*) FROM central.lote_composicao) || '|' || (SELECT count(*) FROM migracao.revisao_categoria_lote)"
}

if [ "$(sql 'SELECT count(*) FROM migracao.execucao')" != "0" ]; then
  echo "ERRO: este banco já recebeu uma importação. Monte um banco limpo: pnpm banco:testar, pnpm banco:semear e pnpm banco:semear-app-atual." >&2
  exit 1
fi

EXEMPLO=a7a10002-0000-4000-8000-000000000001
PASTO_MANGUEIRA=a7a10004-0000-4000-8000-000000000002
PASTO_BURITI=a7a10004-0000-4000-8000-000000000009
PASTO_DO_RIO=a7a10004-0000-4000-8000-000000000038
LOTE_GARROTES=a7a10005-0000-4000-8000-000000000001
LOTE_MISTO=a7a10005-0000-4000-8000-000000000002
LOTE_VACAS_PARIDAS=a7a10005-0000-4000-8000-000000000008
LOTE_TOURO_SEM_PASTO=a7a10005-0000-4000-8000-000000000010
LOTE_ARQUIVADO=a7a10005-0000-4000-8000-000000000011
HOJE_NA_FAZENDA="(now() AT TIME ZONE 'America/Sao_Paulo')::date"
PUBLIC_ANTES="$(foto_do_public)"

composicao_do_lote() {
  sql "SELECT $2 FROM migracao.de_para d JOIN central.lote l ON l.id = d.id_destino
       JOIN central.lote_composicao c ON c.lote_id = l.id JOIN central.categoria_animal k ON k.id = c.categoria_id
       WHERE d.tabela_destino = 'lote' AND d.id_origem = '$1'"
}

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

confere 'C1 · lotes ativos com pasto importados = origem; arquivado não entra' \
  "$(sql "SELECT count(*) || '|0' FROM public.lots l JOIN public.pastures p ON p.id = l.pasture_id
          JOIN public.retiros r ON r.id = p.retiro_id AND r.farm_id = l.farm_id WHERE l.arquivado_em IS NULL")" \
  "$(sql "SELECT count(*) FILTER (WHERE tabela_destino = 'lote') || '|' ||
                 count(*) FILTER (WHERE id_origem = '$LOTE_ARQUIVADO') FROM migracao.de_para")"

confere 'C2 · cabeças por fazenda: composição dos lotes importados + lotes sem pasto em revisão = animal_count dos ativos' \
  "$(sql "SELECT string_agg(f.name || ':' || x.total, ',' ORDER BY f.name) FROM public.farms f
          JOIN (SELECT farm_id, sum(animal_count) AS total FROM public.lots WHERE arquivado_em IS NULL GROUP BY farm_id) x ON x.farm_id = f.id")" \
  "$(sql "SELECT string_agg(f.name || ':' || (
            coalesce((SELECT sum(c.cabecas) FROM central.lote_composicao c WHERE c.fazenda_id = df.id_destino AND c.lote_id IN (
              SELECT d.id_destino FROM migracao.de_para d WHERE d.tabela_destino = 'lote')), 0) +
            coalesce((SELECT sum(r.cabecas) FROM migracao.revisao_categoria_lote r WHERE r.fazenda_id = df.id_destino AND r.motivo = 'sem_local'), 0)),
            ',' ORDER BY f.name)
          FROM public.farms f JOIN migracao.de_para df ON df.id_origem = f.id AND df.tabela_destino = 'fazenda'
          WHERE EXISTS (SELECT 1 FROM public.lots l WHERE l.farm_id = f.id AND l.arquivado_em IS NULL)")"

confere 'C3 · cabeças por lote: a composição e o lote_criado batem com animal_count' \
  '0|0' \
  "$(sql "SELECT count(*) FILTER (WHERE l.animal_count <> (SELECT sum(c.cabecas) FROM central.lote_composicao c WHERE c.lote_id = d.id_destino))
                 || '|' || count(*) FILTER (WHERE l.animal_count <> (
                   SELECT sum((x ->> 'cabecas')::int) FROM central.lote lo JOIN central.evento e ON e.id = lo.criado_por_evento_id
                   CROSS JOIN jsonb_array_elements(e.payload -> 'composicao') x WHERE lo.id = d.id_destino))
          FROM migracao.de_para d JOIN public.lots l ON l.id = d.id_origem WHERE d.tabela_destino = 'lote'")"

confere 'D-822 · código L-0001… único na fazenda, na ordem de criação, e o lote fica no pasto de origem' \
  'L-0001|Garrotes Nelore|Sede|7|7' \
  "$(composicao_do_lote "$LOTE_GARROTES" "l.codigo || '|' || l.nome || '|' || (SELECT p.nome FROM central.pasto p WHERE p.id = l.local_id) || '|' ||
       (SELECT count(*) FROM central.lote o WHERE o.fazenda_id = l.fazenda_id) || '|' ||
       (SELECT count(DISTINCT o.codigo) FROM central.lote o WHERE o.fazenda_id = l.fazenda_id)")"

confere 'D-707 · cada lote importado nasce de um lote_criado com origem migracao, no dia da fazenda da criação' \
  "$(sql "SELECT count(*) || '|' || count(*) || '|2026-03-02' FROM migracao.de_para WHERE tabela_destino = 'lote'")" \
  "$(sql "SELECT count(*) || '|' || count(*) FILTER (WHERE e.tipo = 'lote_criado' AND e.origem = 'migracao' AND e.situacao = 'aceito'
                   AND e.payload ->> 'codigo' = l.codigo) || '|' ||
                 max(e.dia_fato) FILTER (WHERE d.id_origem = '$LOTE_GARROTES')
          FROM migracao.de_para d JOIN central.lote l ON l.id = d.id_destino JOIN central.evento e ON e.id = l.criado_por_evento_id
          WHERE d.tabela_destino = 'lote'")"

confere 'D-061, D-830, D-835 · composição: cabeças, categoria do de-para, sexo, era estimada pela idade de referência' \
  'garrote|macho|126|true|true' \
  "$(composicao_do_lote "$LOTE_GARROTES" "k.codigo || '|' || c.sexo || '|' || c.cabecas || '|' || c.era_estimada || '|' ||
       (c.era = (date_trunc('month', $HOJE_NA_FAZENDA) - interval '16 months')::date)")"

confere 'D-140 · peso importado com a data da importação, estimado, e a origem app atual no evento' \
  '326.000|true|true|app_atual' \
  "$(composicao_do_lote "$LOTE_GARROTES" "c.peso_medio_kg || '|' || (c.peso_data = $HOJE_NA_FAZENDA) || '|' || c.peso_estimado || '|' ||
       (SELECT e.payload -> 'composicao' -> 0 ->> 'peso_origem' FROM central.evento e WHERE e.id = l.criado_por_evento_id)")"

confere 'D-043 · lote sem peso fica sem peso e sem data (o cálculo usa a UA da categoria como estimada)' \
  'vaca_com_cria|sem peso|false' \
  "$(composicao_do_lote "$LOTE_VACAS_PARIDAS" "k.codigo || '|' || coalesce(c.peso_medio_kg::text, 'sem peso') || '|' || c.peso_estimado")"

confere 'D-830 · lote sem categoria entra como a_revisar, sem sexo inventado, com cabeças e peso na lotação' \
  'a_revisar|sem sexo|20|324.000' \
  "$(composicao_do_lote "$LOTE_MISTO" "k.codigo || '|' || coalesce(c.sexo, 'sem sexo') || '|' || c.cabecas || '|' || c.peso_medio_kg")"

confere 'D-830 · lotes a_revisar (sem categoria, "bezerro", "Boi") vão para revisao_categoria_lote, pendentes' \
  '3|3' \
  "$(sql "SELECT count(*) || '|' || count(*) FILTER (WHERE r.revisor_id IS NULL AND r.categoria_codigo IS NULL)
          FROM migracao.revisao_categoria_lote r WHERE r.motivo = 'categoria' AND r.lote_origem_id::text LIKE 'a7a10005-%'")"

confere 'D-844 · lote ativo sem pasto não vira lote e fica em revisão sem_local com as cabeças e a categoria sugerida' \
  '0|sem_local|touro|macho|1' \
  "$(sql "SELECT (SELECT count(*) FROM migracao.de_para WHERE id_origem = '$LOTE_TOURO_SEM_PASTO') || '|' ||
                 r.motivo || '|' || r.categoria_codigo || '|' || r.sexo || '|' || r.cabecas
          FROM migracao.revisao_categoria_lote r WHERE r.lote_origem_id = '$LOTE_TOURO_SEM_PASTO'")"

confere 'a execução guarda as cabeças: importadas + sem pasto = origem' \
  "true|$(sql "SELECT sum(animal_count) FROM public.lots WHERE arquivado_em IS NULL AND pasture_id IS NULL")" \
  "$(sql "SELECT ((contagens -> 'cabecas' ->> 'importadas')::int + (contagens -> 'cabecas' ->> 'sem_pasto')::int
                  = (contagens -> 'cabecas' ->> 'origem')::int) || '|' || (contagens -> 'cabecas' ->> 'sem_pasto')
          FROM migracao.execucao ORDER BY iniciada_em DESC LIMIT 1")"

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
       WHERE pasto_origem_id = '$PASTO_BURITI';
     UPDATE central.lote_composicao SET categoria_id = (SELECT id FROM central.categoria_animal WHERE codigo = 'garrote' LIMIT 1), sexo = 'macho'
       WHERE lote_id = (SELECT id_destino FROM migracao.de_para WHERE tabela_destino = 'lote' AND id_origem = '$LOTE_MISTO');
     UPDATE migracao.revisao_categoria_lote SET categoria_codigo = 'garrote', sexo = 'macho', era = '2025-08-01', revisor_id = '$CONSULTOR',
       revisado_em = now() WHERE lote_origem_id = '$LOTE_MISTO';" >/dev/null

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

confere 'D-830 · a categoria revisada pelo consultor é mantida na segunda rodada' \
  'garrote|macho|garrote|true' \
  "$(composicao_do_lote "$LOTE_MISTO" "k.codigo || '|' || c.sexo || '|' ||
       (SELECT r.categoria_codigo || '|' || (r.revisor_id IS NOT NULL) FROM migracao.revisao_categoria_lote r WHERE r.lote_origem_id = '$LOTE_MISTO')")"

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
