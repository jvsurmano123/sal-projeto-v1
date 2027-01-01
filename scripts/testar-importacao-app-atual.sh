#!/usr/bin/env bash
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
export BANCO_URL="${BANCO_URL:-$(bash "$RAIZ/scripts/banco.sh" url)}"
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
         UNION ALL SELECT p::text FROM public.pastures p UNION ALL SELECT l::text FROM public.lots l
         UNION ALL SELECT s::text FROM public.supplements s UNION ALL SELECT i::text FROM public.supplement_ingredients i
         UNION ALL SELECT sf::text FROM public.supplement_formulas sf) x"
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
         UNION ALL SELECT 'revisao_lote:' || rl::text FROM migracao.revisao_categoria_lote rl
         UNION ALL SELECT 'suplemento:' || s::text FROM central.suplemento s
         UNION ALL SELECT 'embalagem:' || e::text FROM central.embalagem e
         UNION ALL SELECT 'insumo:' || i::text FROM central.insumo_fazenda i
         UNION ALL SELECT 'formula:' || f::text FROM central.formula f
         UNION ALL SELECT 'formula_versao:' || v::text FROM central.formula_versao v
         UNION ALL SELECT 'formula_ingrediente:' || fi::text FROM central.formula_ingrediente fi
         UNION ALL SELECT 'suplemento_atual:' || sa::text FROM migracao.suplemento_atual_lote sa
         UNION ALL SELECT 'usuario:' || u::text FROM central.usuario u
         UNION ALL SELECT 'equipe:' || e::text FROM central.equipe_maxima e
         UNION ALL SELECT 'atribuicao:' || a::text FROM central.atribuicao_cliente a
         UNION ALL SELECT 'vinculo:' || v.usuario_id || v.fazenda_id || v.papel_vinculo FROM central.vinculo_fazenda v
         UNION ALL SELECT 'revisao_consultor:' || rc::text FROM migracao.revisao_consultor rc) x"
}

contagens_do_central() {
  sql "SELECT (SELECT count(*) FROM central.cliente) || '|' || (SELECT count(*) FROM central.fazenda) || '|' ||
              (SELECT count(*) FROM central.retiro) || '|' || (SELECT count(*) FROM central.pasto) || '|' ||
              (SELECT count(*) FROM migracao.de_para) || '|' || (SELECT count(*) FROM central.lote) || '|' ||
              (SELECT count(*) FROM central.lote_composicao) || '|' || (SELECT count(*) FROM migracao.revisao_categoria_lote) || '|' ||
              (SELECT count(*) FROM central.suplemento) || '|' || (SELECT count(*) FROM central.embalagem) || '|' ||
              (SELECT count(*) FROM central.insumo_fazenda) || '|' || (SELECT count(*) FROM central.formula_versao) || '|' ||
              (SELECT count(*) FROM central.formula_ingrediente) || '|' || (SELECT count(*) FROM migracao.suplemento_atual_lote) || '|' ||
              (SELECT count(*) FROM central.usuario) || '|' || (SELECT count(*) FROM central.equipe_maxima) || '|' ||
              (SELECT count(*) FROM central.atribuicao_cliente) || '|' || (SELECT count(*) FROM migracao.revisao_consultor)"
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
MINERAL_80=a7a10006-0000-4000-8000-000000000001
PROTEINADO=a7a10006-0000-4000-8000-000000000002
SAL_PRONTO=a7a10006-0000-4000-8000-000000000003
NUCLEO_MINERAL=a7a10007-0000-4000-8000-000000000001
MILHO_GRAO=a7a10007-0000-4000-8000-000000000006
CALCARIO=a7a10007-0000-4000-8000-000000000008
HOJE_NA_FAZENDA="(now() AT TIME ZONE 'America/Sao_Paulo')::date"
CONSULTORA_A=a7a10001-0000-4000-8000-000000000001
CONSULTOR_B=a7a10001-0000-4000-8000-000000000005
CONTROLLER_SEM_FAZENDA=a7a10001-0000-4000-8000-000000000099
LISTAS="$(mktemp -d)"
trap 'rm -rf "$LISTAS"' EXIT

sql "INSERT INTO auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
     VALUES ('$CONTROLLER_SEM_FAZENDA', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
             'controller.sem.fazenda@maxima.test', '{}', now(), now());
     INSERT INTO public.profiles (id, farm_id, role, full_name) VALUES ('$CONTROLLER_SEM_FAZENDA', NULL, 'controller', 'Paula Reis Moura')
     ON CONFLICT (id) DO UPDATE SET farm_id = NULL, role = 'controller', full_name = EXCLUDED.full_name;" >/dev/null

fazendas_que_ve() {
  sql "INSERT INTO auth.sessions (id, user_id, created_at, updated_at) VALUES ('$1', '$1', now(), now())
       ON CONFLICT (id) DO NOTHING;" >/dev/null
  sql "SET ROLE authenticated;
       SET request.jwt.claims = '{\"sub\": \"$1\", \"role\": \"authenticated\", \"aal\": \"aal2\", \"session_id\": \"$1\"}';
       SELECT coalesce(string_agg(nome, ',' ORDER BY nome), 'nenhuma') FROM central.fazenda;"
}

definir_equipe() {
  node "$RAIZ/scripts/definir-equipe.mjs" "$1"
}

conferir() {
  node "$RAIZ/scripts/conferir-importacao.mjs" --relatorio "$LISTAS/pendencias.md" 2>&1
}

PUBLIC_ANTES="$(foto_do_public)"

suplemento() {
  sql "SELECT $2 FROM migracao.de_para d JOIN central.suplemento s ON s.id = d.id_destino
       WHERE d.tabela_destino = 'suplemento' AND d.id_origem = '$1'"
}

insumo() {
  sql "SELECT $2 FROM migracao.de_para d JOIN central.insumo_fazenda i ON i.id = d.id_destino
       WHERE d.tabela_destino = 'insumo_fazenda' AND d.id_origem = '$1'"
}

composicao_do_lote() {
  sql "SELECT $2 FROM migracao.de_para d JOIN central.lote l ON l.id = d.id_destino
       JOIN central.lote_composicao c ON c.lote_id = l.id JOIN central.categoria_animal k ON k.id = c.categoria_id
       WHERE d.tabela_destino = 'lote' AND d.id_origem = '$1'"
}

SAIDA_1="$(importar)"

CONFERENCIA_1="$(conferir && echo 'saiu ok' || echo 'saiu com erro')"
confere '#324 · importar:conferir depois de uma execução só: C1, C2, C3 e C9 passam e C10 falha com o nome' \
  '4|1|1|saiu com erro' \
  "$(printf '%s' "$CONFERENCIA_1" | grep -c -E '^ok +· C(1|2|3|9) ·' || true)|$(printf '%s' "$CONFERENCIA_1" | grep -c '^FALHOU · C10 ·' || true)|$(printf '%s' "$CONFERENCIA_1" | grep -c '^ERRO: conferência falhou: C10$' || true)|$(printf '%s' "$CONFERENCIA_1" | tail -n 1)"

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

confere 'C1 · suplementos, insumos e inclusões das fórmulas importados = origem' \
  "$(sql "SELECT (SELECT count(*) FROM public.supplements) || '|' || (SELECT count(*) FROM public.supplement_ingredients) || '|' ||
                 (SELECT count(*) FROM public.supplement_formulas)")" \
  "$(sql "SELECT count(*) FILTER (WHERE tabela_destino = 'suplemento') || '|' || count(*) FILTER (WHERE tabela_destino = 'insumo_fazenda')
                 || '|' || count(*) FILTER (WHERE tabela_destino = 'formula_ingrediente') FROM migracao.de_para")"

confere 'spec 0004 §3.4, D-304 · consumption_g_day vira consumo_referencia_g e o tipo vem do nome' \
  'Mineral 80|mineral|80;Proteinado 0,1%|proteinado|300' \
  "$(suplemento "$MINERAL_80" "s.nome || '|' || s.tipo || '|' || s.consumo_referencia_g");$(suplemento "$PROTEINADO" "s.nome || '|' || s.tipo || '|' || s.consumo_referencia_g")"

confere 'D-043 · suplemento sem tipo reconhecível no nome fica sem tipo (a revisar), nunca inventado' \
  'Sal pronto da loja|sem tipo|100' \
  "$(suplemento "$SAL_PRONTO" "s.nome || '|' || coalesce(s.tipo, 'sem tipo') || '|' || s.consumo_referencia_g")"

confere 'spec 0006 P-04 · R$ 6.500,00/t vira R$ 6,50/kg e a unidade é kg, mesmo com o rótulo ton na origem' \
  'Milho grão|6.5000|kg;Núcleo mineral 80P|4.8500|kg' \
  "$(insumo "$MILHO_GRAO" "i.nome || '|' || i.custo_kg || '|' || i.unidade_uso");$(insumo "$NUCLEO_MINERAL" "i.nome || '|' || i.custo_kg || '|' || i.unidade_uso")"

confere 'spec 0006 P-05, D-921 · insumo sem custo na origem fica sem preço, nunca R$ 0' \
  'Calcário calcítico|sem preço' \
  "$(insumo "$CALCARIO" "i.nome || '|' || coalesce(i.custo_kg::text, 'sem preço')")"

confere 'D-905 · o peso do saco da fazenda vira a embalagem de cada suplemento dela' \
  'Saco 30 kg|30.000;Saco 30 kg|30.000' \
  "$(suplemento "$MINERAL_80" "(SELECT e.nome || '|' || e.peso_kg FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo)");$(suplemento "$PROTEINADO" "(SELECT e.nome || '|' || e.peso_kg FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo)")"

confere 'D-905, P-07, D-921 · fazenda sem bag_weight_kg fica sem embalagem, nunca com 30 kg' \
  '0' \
  "$(suplemento "$SAL_PRONTO" "(SELECT count(*) FROM central.embalagem e WHERE e.suplemento_id = s.id)")"

confere 'D-084 · supplement_formulas vira a fórmula v1 (importação) com as inclusões em fração; suplemento sem fórmula fica sem' \
  '1|importacao|4|1.000000|2026-01-10;0' \
  "$(suplemento "$PROTEINADO" "(SELECT v.numero || '|' || v.motivo || '|' || count(fi.id) || '|' || sum(fi.inclusao) || '|' || v.vigente_desde
       FROM central.formula f JOIN central.formula_versao v ON v.formula_id = f.id JOIN central.formula_ingrediente fi ON fi.formula_versao_id = v.id
       WHERE f.suplemento_id = s.id GROUP BY v.id)");$(suplemento "$SAL_PRONTO" "(SELECT count(*) FROM central.formula f WHERE f.suplemento_id = s.id)")"

confere 'spec 0004 §3.4 · a inclusão vem de inclusion_pct ÷ 100 e o grams_per_head_day duplicado é descartado' \
  'Calcário calcítico:0.050000|Núcleo mineral 80P:0.500000|Sal comum:0.450000' \
  "$(suplemento "$MINERAL_80" "(SELECT string_agg(i.nome || ':' || fi.inclusao, '|' ORDER BY i.nome) FROM central.formula f
       JOIN central.formula_versao v ON v.formula_id = f.id JOIN central.formula_ingrediente fi ON fi.formula_versao_id = v.id
       JOIN central.insumo_fazenda i ON i.id = fi.insumo_fazenda_id WHERE f.suplemento_id = s.id)")"

confere 'spec 0006 P-02 · o suplemento atual de cada lote ativo e a categoria do lote ficam no migracao' \
  "$(sql "SELECT count(*) FROM public.lots WHERE arquivado_em IS NULL AND supplement_id IS NOT NULL")|Mineral 80|garrote|true;sem categoria|true" \
  "$(sql "SELECT count(*) FROM migracao.suplemento_atual_lote")|$(sql "SELECT s.nome || '|' || sa.categoria_codigo || '|' || (sa.lote_id IS NOT NULL)
       FROM migracao.suplemento_atual_lote sa JOIN central.suplemento s ON s.id = sa.suplemento_id WHERE sa.lote_origem_id = '$LOTE_GARROTES'");$(sql "SELECT coalesce(sa.categoria_codigo, 'sem categoria') || '|' || (sa.lote_id IS NOT NULL)
       FROM migracao.suplemento_atual_lote sa WHERE sa.lote_origem_id = '$LOTE_MISTO'")"

confere 'D-832 · controller com fazenda vira usuário Máxima com o mesmo id do auth.users, o e-mail de login e 2FA (D-740)' \
  'maxima|consultora.exemplo@maxima.test|true|Renata Campos Albuquerque' \
  "$(sql "SELECT u.tipo || '|' || u.email || '|' || u.dois_fatores_obrigatorio || '|' || u.nome FROM central.usuario u
          JOIN auth.users au ON au.id = u.id WHERE u.id = '$CONSULTORA_A'")"

confere 'D-715 · cada controller vira consultor da equipe Máxima e responsável pelo cliente da fazenda dele' \
  "Fazenda Exemplo:responsavel:$CONSULTORA_A,Sítio Boa Vista:responsavel:$CONSULTOR_B" \
  "$(sql "SELECT string_agg(f.nome || ':' || a.tipo || ':' || a.consultor_id, ',' ORDER BY f.nome)
          FROM central.atribuicao_cliente a JOIN central.fazenda f ON f.cliente_id = a.cliente_id
          JOIN central.equipe_maxima e ON e.usuario_id = a.consultor_id AND e.papel = 'consultor' AND e.ativo
          WHERE a.consultor_id IN ('$CONSULTORA_A', '$CONSULTOR_B') AND a.inicio = $HOJE_NA_FAZENDA AND a.fim IS NULL")"

confere 'D-066 · com o seed: a consultora A vê só a Fazenda Exemplo e o consultor B só o Sítio Boa Vista' \
  'Fazenda Exemplo;Sítio Boa Vista' \
  "$(fazendas_que_ve "$CONSULTORA_A");$(fazendas_que_ve "$CONSULTOR_B")"

confere 'D-910 · perfis de fazenda (admin, capataz, vaqueiro…) não viram usuário do núcleo' \
  '0|0' \
  "$(sql "SELECT (SELECT count(*) FROM central.usuario u JOIN public.profiles p ON p.id = u.id
                  WHERE p.id::text LIKE 'a7a1%' AND p.role IS DISTINCT FROM 'controller')
                 || '|' || (SELECT count(*) FROM migracao.de_para d JOIN public.profiles p ON p.id = d.id_origem
                            WHERE d.tabela_origem = 'profiles' AND p.role IS DISTINCT FROM 'controller')")"

confere 'spec 0004 §3.1 · controller sem fazenda não vira consultor: fica na revisão do dono, pendente' \
  'sem_fazenda|pendente|0' \
  "$(sql "SELECT r.motivo || '|' || CASE WHEN r.resolvida_em IS NULL THEN 'pendente' ELSE 'resolvida' END || '|' ||
                 (SELECT count(*) FROM central.usuario WHERE id = '$CONTROLLER_SEM_FAZENDA')
          FROM migracao.revisao_consultor r WHERE r.perfil_origem_id = '$CONTROLLER_SEM_FAZENDA'")"

confere 'a execução guarda a equipe: consultores de controllers, responsáveis, em revisão e perfis de fazenda fora' \
  "$(sql "SELECT (count(*) FILTER (WHERE role = 'controller') - 1) || '|' || count(*) FILTER (WHERE role = 'controller') || '|' ||
                 (count(*) FILTER (WHERE role = 'controller') - 1) || '|1|' || count(*) FILTER (WHERE role IS DISTINCT FROM 'controller')
          FROM public.profiles")" \
  "$(sql "SELECT e ->> 'consultores' || '|' || (e ->> 'controllers') || '|' || (e ->> 'responsaveis') || '|' || (e ->> 'em_revisao')
                 || '|' || (e ->> 'perfis_de_fazenda_fora_do_nucleo')
          FROM (SELECT contagens -> 'equipe' AS e FROM migracao.execucao ORDER BY iniciada_em DESC LIMIT 1) x")"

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
       revisado_em = now() WHERE lote_origem_id = '$LOTE_MISTO';
     UPDATE central.insumo_fazenda SET custo_kg = 7.1 WHERE id = (
       SELECT id_destino FROM migracao.de_para WHERE tabela_destino = 'insumo_fazenda' AND id_origem = '$MILHO_GRAO');
     UPDATE central.suplemento SET tipo = 'mineral' WHERE id = (
       SELECT id_destino FROM migracao.de_para WHERE tabela_destino = 'suplemento' AND id_origem = '$SAL_PRONTO');
     UPDATE central.atribuicao_cliente SET tipo = 'secundario' WHERE consultor_id = '$CONSULTORA_A';
     INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
       SELECT gen_random_uuid(), f.cliente_id, '$CONSULTOR', 'responsavel', $HOJE_NA_FAZENDA FROM central.fazenda f
       WHERE f.id = '$FAZENDA_EXEMPLO';" >/dev/null
CONTAGENS_1="$(contagens_do_central)"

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

confere 'a atribuição mudada à mão no central não é desfeita: a consultora A segue secundária e o novo responsável fica' \
  "secundario:$CONSULTORA_A,responsavel:$CONSULTOR|0" \
  "$(sql "SELECT string_agg(a.tipo || ':' || a.consultor_id, ',' ORDER BY a.tipo DESC) FROM central.atribuicao_cliente a
          JOIN central.fazenda f ON f.cliente_id = a.cliente_id WHERE f.id = '$FAZENDA_EXEMPLO'")|$(sql "SELECT count(*) FROM migracao.revisao_consultor WHERE perfil_origem_id = '$CONSULTORA_A'")"

confere 'o custo e o tipo ajustados pelo consultor não são sobrescritos' \
  '7.1000|mineral' \
  "$(insumo "$MILHO_GRAO" "i.custo_kg")|$(suplemento "$SAL_PRONTO" "s.tipo")"

FOTO_2="$(foto_do_central)"
importar >/dev/null
confere 'C10 · rodar de novo não muda nenhuma linha nem id' "$FOTO_2" "$(foto_do_central)"

confere 'nunca escreve no public' "$PUBLIC_ANTES" "$(foto_do_public)"

confere 'cada rodada fica registrada em migracao.execucao, concluída e com as contagens' \
  '3|3|local' \
  "$(sql "SELECT count(*) || '|' || count(*) FILTER (WHERE situacao = 'concluida' AND contagens ? 'criados') || '|' || max(ambiente) FROM migracao.execucao")"

cat >"$LISTAS/invalida.json" <<'LISTA'
[{ "email": "ninguem@maxima.test", "papel": "diretoria_tecnica" }]
LISTA
SAIDA_RECUSADA="$(definir_equipe "$LISTAS/invalida.json" 2>&1 || true)"
confere 'equipe:definir · lista com pessoa sem login é recusada inteira, sem gravar e sem expor o e-mail (ENG-112)' \
  "1|0|$CONTAGENS_1" \
  "$(printf '%s' "$SAIDA_RECUSADA" | grep -c 'item 1: não tem login no Auth' || true)|$(printf '%s' "$SAIDA_RECUSADA" | grep -c '@' || true)|$(contagens_do_central)"

cat >"$LISTAS/equipe.json" <<'LISTA'
[
  { "email": "controller.sem.fazenda@maxima.test", "papel": "diretoria_tecnica" },
  { "email": "GESTOR@maxima.test", "papel": "gestor", "regiao": "centro-oeste" }
]
LISTA
SAIDA_EQUIPE="$(definir_equipe "$LISTAS/equipe.json")"
confere 'equipe:definir · a diretoria técnica entra pela lista do dono; o gestor que já existia e a região dele são reaproveitados' \
  'maxima|true|diretoria_tecnica|2|1' \
  "$(sql "SELECT u.tipo || '|' || u.dois_fatores_obrigatorio || '|' || string_agg(e.papel, ',') || '|' ||
                 (SELECT count(*) FROM central.regiao) || '|' ||
                 (SELECT count(*) FROM central.equipe_maxima m JOIN central.usuario g ON g.id = m.usuario_id
                  WHERE g.email = 'gestor@maxima.test' AND m.papel = 'gestor')
          FROM central.usuario u JOIN central.equipe_maxima e ON e.usuario_id = u.id
          WHERE u.id = '$CONTROLLER_SEM_FAZENDA' GROUP BY u.id")"

confere 'equipe:definir · a saída só tem contagens' '0' "$(printf '%s' "$SAIDA_EQUIPE" | grep -c '@' || true)"

FOTO_EQUIPE="$(foto_do_central)"
definir_equipe "$LISTAS/equipe.json" >/dev/null
confere 'equipe:definir · rodar a mesma lista de novo não muda nada' "$FOTO_EQUIPE" "$(foto_do_central)"

importar >/dev/null
confere 'o controller sem fazenda que o dono pôs na equipe pela lista tem a revisão resolvida na importação seguinte' \
  'sem_fazenda|resolvida' \
  "$(sql "SELECT r.motivo || '|' || CASE WHEN r.resolvida_em IS NULL THEN 'pendente' ELSE 'resolvida' END
          FROM migracao.revisao_consultor r WHERE r.perfil_origem_id = '$CONTROLLER_SEM_FAZENDA'")"

importar >/dev/null
CONFERENCIA_FINAL="$(conferir && echo 'saiu ok' || echo 'saiu com erro')"
confere '#324 · importar:conferir com duas execuções iguais: as cinco conferências passam' \
  '5|0|saiu ok' \
  "$(printf '%s' "$CONFERENCIA_FINAL" | grep -c -E '^ok +· C(1|2|3|9|10) ·' || true)|$(printf '%s' "$CONFERENCIA_FINAL" | grep -c 'FALHOU' || true)|$(printf '%s' "$CONFERENCIA_FINAL" | tail -n 1)"

confere 'ENG-112 · a saída do importar:conferir só tem contagens: sem nome de fazenda, lote, pasto nem e-mail' \
  '0' \
  "$(printf '%s' "$CONFERENCIA_FINAL" | grep -c -E 'Fazenda Exemplo|Boa Vista|Rebanho|Buriti|@' || true)"

RELATORIO="$(cat "$LISTAS/pendencias.md")"
confere 'D-830 · o relatório lista por fazenda o lote sem categoria com o texto da origem; o lote revisado sai da lista' \
  '1|0' \
  "$(printf '%s' "$RELATORIO" | grep -c -E '^\| L-[0-9]+ \| Bois 2025 \| 87 \| Boi \|' || true)|$(printf '%s' "$RELATORIO" | grep -c 'Rebanho misto' || true)"

confere 'D-830, D-043 · o relatório lista o pasto sem forrageira com o capim do app atual e o pasto sem AEE; o revisado sai' \
  '1|1|0' \
  "$(printf '%s' "$RELATORIO" | grep -c -E '^\| Manga dos Bezerros \| Retiro Único \| capim gordura \|' || true)|$(printf '%s' "$RELATORIO" | grep -c -E '^\| Pasto do Rio \|.*sem AEE' || true)|$(printf '%s' "$RELATORIO" | grep -c -E '^\| Buriti \|' || true)"

confere 'D-905, P-05, D-844 · o relatório aponta a fazenda sem peso do saco, o insumo sem custo e o lote sem pasto' \
  '1|1|1|0' \
  "$(printf '%s' "$RELATORIO" | grep -c -E '^\| Sítio Boa Vista \|.*\| falta \|' || true)|$(printf '%s' "$RELATORIO" | grep -c -E '^\| Calcário calcítico \|' || true)|$(printf '%s' "$RELATORIO" | grep -c -E '^\| Touro emprestado \| 1 \|' || true)|$(printf '%s' "$RELATORIO" | grep -c -E '^\| Milho grão \|' || true)"

confere 'ENG-112 · o relatório não traz dado pessoal: nem e-mail nem nome de pessoa' \
  '0' \
  "$(printf '%s' "$RELATORIO" | grep -c -E '@|Renata|Paula' || true)"

LOTE_GARROTES_NOVO="$(sql "SELECT id_destino FROM migracao.de_para WHERE tabela_destino = 'lote' AND id_origem = '$LOTE_GARROTES'")"
sql "UPDATE central.lote_composicao SET cabecas = cabecas + 1 WHERE lote_id = '$LOTE_GARROTES_NOVO'" >/dev/null
CONFERENCIA_QUEBRADA="$(conferir && echo 'saiu ok' || echo 'saiu com erro')"
sql "UPDATE central.lote_composicao SET cabecas = cabecas - 1 WHERE lote_id = '$LOTE_GARROTES_NOVO'" >/dev/null
confere '#324 · uma cabeça a mais num lote do central derruba C2 e C3, com o nome das conferências e erro' \
  '1|1|1|saiu com erro' \
  "$(printf '%s' "$CONFERENCIA_QUEBRADA" | grep -c '^FALHOU · C2 ·' || true)|$(printf '%s' "$CONFERENCIA_QUEBRADA" | grep -c '^FALHOU · C3 ·' || true)|$(printf '%s' "$CONFERENCIA_QUEBRADA" | grep -c '^ERRO: conferência falhou: C2, C3$' || true)|$(printf '%s' "$CONFERENCIA_QUEBRADA" | tail -n 1)"

if [ "$FALHAS" -gt 0 ]; then
  echo "FALHOU: $FALHAS conferência(s) da importação"
  exit 1
fi
echo "ok: todas as conferências da importação passaram"
