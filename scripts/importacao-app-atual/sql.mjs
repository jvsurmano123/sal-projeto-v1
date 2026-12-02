export const VERSAO_DO_IMPORTADOR = '321.1';

export const literal = (texto) => `'${String(texto).replaceAll("'", "''")}'`;

const lista = (consulta) => `coalesce((${consulta}), '[]'::json)`;

export function consultaDeLeitura(autorEmail) {
  return `SET TRANSACTION READ ONLY;
SET LOCAL search_path = '';
SELECT json_build_object(
  'autorId', (SELECT u.id FROM central.usuario u
              WHERE lower(u.email) = lower(${literal(autorEmail)}) AND u.tipo = 'maxima' AND u.ativo),
  'fazendas', ${lista(`SELECT json_agg(json_build_object('id', f.id, 'nome', f.name, 'pesoDoSacoKg', f.bag_weight_kg) ORDER BY f.id) FROM public.farms f`)},
  'retiros', ${lista(`SELECT json_agg(json_build_object('id', r.id, 'fazendaOrigemId', r.farm_id, 'nome', r.name) ORDER BY r.id)
               FROM public.retiros r`)},
  'pastos', ${lista(`SELECT json_agg(json_build_object(
                 'id', p.id, 'retiroOrigemId', p.retiro_id, 'nome', p.name,
                 'areaHa', p.total_area_ha, 'aeePct', p.effective_area_pct,
                 'especieTexto', p.grass_species, 'especieCodigo', de.forrageira_codigo,
                 'tipoTexto', p.grass_type, 'tipoCodigo', dt.forrageira_codigo) ORDER BY p.id)
               FROM public.pastures p
               LEFT JOIN migracao.de_para_forrageira de
                 ON de.campo_origem = 'grass_species' AND de.texto_normalizado = migracao.normalizar_texto(p.grass_species)
               LEFT JOIN migracao.de_para_forrageira dt
                 ON dt.campo_origem = 'grass_type' AND dt.texto_normalizado = migracao.normalizar_texto(p.grass_type)`)},
  'dePara', ${lista(`SELECT json_agg(json_build_object('tabelaOrigem', d.tabela_origem, 'idOrigem', d.id_origem,
                 'tabelaDestino', d.tabela_destino, 'idDestino', d.id_destino))
               FROM migracao.de_para d WHERE d.tabela_origem IN ('farms', 'retiros', 'pastures', 'lots', 'supplements', 'supplement_ingredients',
                 'supplement_formulas', 'profiles')`)},
  'lotes', ${lista(`SELECT json_agg(json_build_object(
                 'id', l.id, 'fazendaOrigemId', l.farm_id, 'pastoOrigemId', l.pasture_id, 'nome', l.name,
                 'cabecas', l.animal_count, 'criadoEm', l.created_at, 'categoriaTexto', l.animal_category,
                 'categoriaCodigo', dc.categoria_codigo, 'sexo', l.animal_sex, 'pesoKg', l.average_weight_kg, 'suplementoOrigemId', l.supplement_id) ORDER BY l.id)
               FROM public.lots l
               LEFT JOIN migracao.de_para_categoria dc ON dc.texto_normalizado = migracao.normalizar_texto(l.animal_category)
               WHERE l.arquivado_em IS NULL`)},
  'categorias', coalesce((SELECT json_object_agg(c.codigo, json_build_object('id', c.id, 'sexo', c.sexo, 'tecnica', c.tecnica))
                 FROM central.categoria_animal c
                 WHERE c.padrao_versao_id = (SELECT v.id FROM central.padrao_versao v
                   WHERE v.tipo = 'categorias' AND v.estado = 'publicada' AND v.vigente_desde <= current_date
                   ORDER BY v.numero DESC LIMIT 1)), '{}'::json),
  'ultimoCodigoPorFazenda', coalesce((SELECT json_object_agg(x.fazenda_id, x.numero) FROM (
                 SELECT l.fazenda_id, max(substring(l.codigo FROM 3)::int) AS numero FROM central.lote l GROUP BY l.fazenda_id) x),
                 '{}'::json),
  'fusoPorFazenda', coalesce((SELECT json_object_agg(f.id, f.fuso) FROM central.fazenda f), '{}'::json),
  'lotesComRevisao', ${lista(`SELECT json_agg(DISTINCT r.lote_origem_id) FROM migracao.revisao_categoria_lote r`)},
  'forrageiras', coalesce((SELECT json_object_agg(f.codigo, f.id) FROM central.forrageira f
                 WHERE f.padrao_versao_id = (SELECT v.id FROM central.padrao_versao v
                   WHERE v.tipo = 'forrageiras' AND v.estado = 'publicada' AND v.vigente_desde <= current_date
                   ORDER BY v.numero DESC LIMIT 1)), '{}'::json),
  'revisoesDePasto', ${lista(`SELECT json_agg(json_build_object('pastoOrigemId', r.pasto_origem_id,
                 'forrageiraCodigo', r.forrageira_codigo, 'aeeFracao', r.aee_fracao, 'revisado', r.revisor_id IS NOT NULL))
               FROM migracao.revisao_forrageira_pasto r`)},
  'pastosComParametro', ${lista(`SELECT json_agg(DISTINCT pp.pasto_id) FROM central.pasto_parametro pp`)},
  'suplementos', ${lista(`SELECT json_agg(json_build_object('id', s.id, 'fazendaOrigemId', s.farm_id, 'nome', s.name,
                 'consumoGDia', s.consumption_g_day, 'criadoEm', s.created_at) ORDER BY s.id) FROM public.supplements s`)},
  'insumos', ${lista(`SELECT json_agg(json_build_object('id', i.id, 'fazendaOrigemId', i.farm_id, 'nome', i.name,
                 'custoUnitario', i.unit_cost, 'criadoEm', i.created_at) ORDER BY i.id) FROM public.supplement_ingredients i`)},
  'formulas', ${lista(`SELECT json_agg(json_build_object('id', sf.id, 'suplementoOrigemId', sf.supplement_id,
                 'insumoOrigemId', sf.ingredient_id, 'inclusaoPct', sf.inclusion_pct) ORDER BY sf.id) FROM public.supplement_formulas sf`)},
  'nomesDeSuplemento', coalesce((SELECT json_object_agg(x.fazenda_id, x.nomes) FROM (
                 SELECT s.fazenda_id, json_agg(s.nome) AS nomes FROM central.suplemento s WHERE s.ativo GROUP BY s.fazenda_id) x),
                 '{}'::json),
  'nomesDeInsumo', coalesce((SELECT json_object_agg(x.fazenda_id, x.nomes) FROM (
                 SELECT i.fazenda_id, json_agg(i.nome) AS nomes FROM central.insumo_fazenda i WHERE i.ativo GROUP BY i.fazenda_id) x),
                 '{}'::json),
  'lotesComSuplementoAtual', ${lista(`SELECT json_agg(sa.lote_origem_id) FROM migracao.suplemento_atual_lote sa`)},
  'consultores', ${lista(`SELECT json_agg(json_build_object(
                 'id', p.id, 'fazendaOrigemId', p.farm_id,
                 'nome', coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(au.raw_user_meta_data ->> 'full_name'), '')),
                 'email', nullif(btrim(au.email), ''),
                 'usuarioTipo', cu.tipo,
                 'emailEmUsoPorOutro', EXISTS (SELECT 1 FROM central.usuario o
                   WHERE o.id <> p.id AND lower(btrim(o.email)) = lower(btrim(au.email))),
                 'jaEConsultor', EXISTS (SELECT 1 FROM central.equipe_maxima e WHERE e.usuario_id = p.id AND e.papel = 'consultor'))
                 ORDER BY p.id)
               FROM public.profiles p
               LEFT JOIN auth.users au ON au.id = p.id
               LEFT JOIN central.usuario cu ON cu.id = p.id
               WHERE p.role = 'controller'`)},
  'clientePorFazenda', coalesce((SELECT json_object_agg(f.id, f.cliente_id) FROM central.fazenda f), '{}'::json),
  'responsaveisPorCliente', coalesce((SELECT json_object_agg(x.cliente_id, x.consultores) FROM (
                 SELECT a.cliente_id, json_agg(DISTINCT a.consultor_id) AS consultores
                 FROM central.atribuicao_cliente a
                 WHERE a.tipo = 'responsavel'
                   AND (a.fim IS NULL OR a.fim > coalesce((SELECT min((now() AT TIME ZONE f.fuso)::date) FROM central.fazenda f
                                                          WHERE f.cliente_id = a.cliente_id), current_date))
                 GROUP BY a.cliente_id) x), '{}'::json),
  'revisoesDeConsultor', ${lista(`SELECT json_agg(json_build_object('perfilOrigemId', r.perfil_origem_id, 'motivo', r.motivo,
                 'fazendaId', r.fazenda_id, 'usuarioId', r.usuario_id, 'resolvida', r.resolvida_em IS NOT NULL))
               FROM migracao.revisao_consultor r`)}
);
`;
}

const registros = (chave, colunas) =>
  `jsonb_to_recordset((SELECT plano -> '${chave}' FROM pg_temp.importacao)) AS x(${colunas})`;

export function gravacaoDoPlano({ plano, execucao }) {
  const criados = {
    clientes_provisorios: plano.clientes.length,
    fazendas: plano.fazendas.length,
    retiros: plano.retiros.length,
    pastos: plano.pastos.length,
    pasto_parametros: plano.parametros.length,
    revisoes_pendentes: plano.revisoesPendentes.length,
    lotes: plano.lotes.length,
    eventos_lote_criado: plano.eventos.length,
    lote_composicoes: plano.composicoes.length,
    revisoes_de_lote_pendentes: plano.revisoesDeLote.length,
    suplementos: plano.suplementos.length,
    embalagens: plano.embalagens.length,
    insumos: plano.insumos.length,
    formulas: plano.formulas.length,
    formula_ingredientes: plano.ingredientesDaFormula.length,
    suplementos_atuais_de_lote: plano.suplementosAtuaisDeLote.length,
    usuarios_da_equipe: plano.usuarios.length,
    consultores: plano.equipe.length,
    atribuicoes_de_responsavel: plano.atribuicoes.length,
    revisoes_de_consultor: plano.revisoesDeConsultor.length,
    de_para: plano.dePara.length,
  };
  return `SET LOCAL search_path = '';
CREATE TEMP TABLE importacao ON COMMIT DROP AS SELECT ${literal(JSON.stringify(plano))}::jsonb AS plano;

INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script)
VALUES (${literal(execucao.id)}, ${literal(execucao.ambiente)}, ${literal(execucao.executadaPor)}, ${literal(VERSAO_DO_IMPORTADOR)});

INSERT INTO central.cliente (id, nome, provisorio)
SELECT x.id, x.nome, true FROM ${registros('clientes', 'id uuid, nome text')}
ON CONFLICT DO NOTHING;

INSERT INTO central.fazenda (id, cliente_id, nome, fuso)
SELECT x.id, x."clienteId", x.nome, x.fuso FROM ${registros('fazendas', 'id uuid, "clienteId" uuid, nome text, fuso text')}
ON CONFLICT DO NOTHING;

INSERT INTO central.retiro (id, fazenda_id, nome)
SELECT x.id, x."fazendaId", x.nome FROM ${registros('retiros', 'id uuid, "fazendaId" uuid, nome text')}
ON CONFLICT DO NOTHING;

INSERT INTO central.pasto (id, fazenda_id, retiro_id, nome, area_oficial_ha)
SELECT x.id, x."fazendaId", x."retiroId", x.nome, x."areaOficialHa"
FROM ${registros('pastos', 'id uuid, "fazendaId" uuid, "retiroId" uuid, nome text, "areaOficialHa" numeric')}
ON CONFLICT DO NOTHING;

INSERT INTO central.pasto_parametro (id, fazenda_id, pasto_id, forrageira_id, aee_fracao, autor_id)
SELECT x.id, x."fazendaId", x."pastoId", x."forrageiraId", x."aeeFracao", x."autorId"
FROM ${registros('parametros', 'id uuid, "fazendaId" uuid, "pastoId" uuid, "forrageiraId" uuid, "aeeFracao" numeric, "autorId" uuid')}
WHERE NOT EXISTS (SELECT 1 FROM central.pasto_parametro pp WHERE pp.pasto_id = x."pastoId")
ON CONFLICT DO NOTHING;

INSERT INTO migracao.revisao_forrageira_pasto (id, fazenda_id, pasto_origem_id, forrageira_codigo, aee_fracao, revisor_id, revisado_em)
SELECT x.id, x."fazendaId", x."pastoOrigemId", x."forrageiraCodigo", x."aeeFracao", NULL, NULL
FROM ${registros('revisoesPendentes', 'id uuid, "fazendaId" uuid, "pastoOrigemId" uuid, "forrageiraCodigo" text, "aeeFracao" numeric')}
ON CONFLICT DO NOTHING;

INSERT INTO central.evento (id, fazenda_id, tipo, dia_fato, registrado_em, autor_id, origem, payload, payload_versao, situacao, regra_versao)
SELECT x.id, x."fazendaId", 'lote_criado', x."diaFato", x."registradoEm", x."autorId", 'migracao', x.payload, 1, 'aceito',
       ${literal(VERSAO_DO_IMPORTADOR)}
FROM ${registros('eventos', 'id uuid, "fazendaId" uuid, "diaFato" date, "registradoEm" timestamptz, "autorId" uuid, payload jsonb')}
ON CONFLICT DO NOTHING;

INSERT INTO central.lote (id, fazenda_id, codigo, nome, local_tipo, local_id, criado_por_evento_id)
SELECT x.id, x."fazendaId", x.codigo, x.nome, 'pasto', x."localId", x."eventoId"
FROM ${registros('lotes', 'id uuid, "fazendaId" uuid, codigo text, nome text, "localId" uuid, "eventoId" uuid')}
ON CONFLICT DO NOTHING;

INSERT INTO central.lote_composicao (id, fazenda_id, lote_id, categoria_id, sexo, era, era_estimada, cabecas, peso_medio_kg, peso_data,
  peso_estimado)
SELECT x.id, x."fazendaId", x."loteId", x."categoriaId", x.sexo, x.era, x."eraEstimada", x.cabecas, x."pesoMedioKg", x."pesoData",
       x."pesoEstimado"
FROM ${registros(
    'composicoes',
    'id uuid, "fazendaId" uuid, "loteId" uuid, "categoriaId" uuid, sexo text, era date, "eraEstimada" boolean, cabecas integer, "pesoMedioKg" numeric, "pesoData" date, "pesoEstimado" boolean',
  )}
ON CONFLICT DO NOTHING;

INSERT INTO migracao.revisao_categoria_lote (id, fazenda_id, lote_origem_id, linha, motivo, texto_origem, categoria_codigo, sexo, era,
  era_estimada, cabecas, revisor_id, revisado_em)
SELECT x.id, x."fazendaId", x."loteOrigemId", 1, x.motivo, x."textoOrigem", x."categoriaCodigo", x.sexo, NULL, true, x.cabecas, NULL, NULL
FROM ${registros(
    'revisoesDeLote',
    'id uuid, "fazendaId" uuid, "loteOrigemId" uuid, motivo text, "textoOrigem" text, "categoriaCodigo" text, sexo text, cabecas integer',
  )}
ON CONFLICT DO NOTHING;

INSERT INTO central.suplemento (id, fazenda_id, nome, tipo, consumo_referencia_g)
SELECT x.id, x."fazendaId", x.nome, x.tipo, x."consumoReferenciaG"
FROM ${registros('suplementos', 'id uuid, "fazendaId" uuid, nome text, tipo text, "consumoReferenciaG" integer')}
ON CONFLICT DO NOTHING;

INSERT INTO central.embalagem (id, fazenda_id, suplemento_id, nome, peso_kg)
SELECT x.id, x."fazendaId", x."suplementoId", x.nome, x."pesoKg"
FROM ${registros('embalagens', 'id uuid, "fazendaId" uuid, "suplementoId" uuid, nome text, "pesoKg" numeric')}
ON CONFLICT DO NOTHING;

INSERT INTO central.insumo_fazenda (id, fazenda_id, nome, tipo, unidade_uso, custo_kg)
SELECT x.id, x."fazendaId", x.nome, 'ingrediente', 'kg', x."custoKg"
FROM ${registros('insumos', 'id uuid, "fazendaId" uuid, nome text, "custoKg" numeric')}
ON CONFLICT DO NOTHING;

INSERT INTO central.formula (id, fazenda_id, suplemento_id)
SELECT x.id, x."fazendaId", x."suplementoId" FROM ${registros('formulas', 'id uuid, "fazendaId" uuid, "suplementoId" uuid')}
ON CONFLICT DO NOTHING;

INSERT INTO central.formula_versao (id, fazenda_id, formula_id, numero, vigente_desde, motivo, autor_id)
SELECT x.id, x."fazendaId", x."formulaId", 1, x."vigenteDesde", 'importacao', x."autorId"
FROM ${registros('versoesDeFormula', 'id uuid, "fazendaId" uuid, "formulaId" uuid, "vigenteDesde" date, "autorId" uuid')}
ON CONFLICT DO NOTHING;

INSERT INTO central.formula_ingrediente (id, fazenda_id, formula_versao_id, insumo_fazenda_id, inclusao)
SELECT x.id, x."fazendaId", x."formulaVersaoId", x."insumoId", x.inclusao
FROM ${registros('ingredientesDaFormula', 'id uuid, "fazendaId" uuid, "formulaVersaoId" uuid, "insumoId" uuid, inclusao numeric')}
ON CONFLICT DO NOTHING;

INSERT INTO migracao.suplemento_atual_lote (id, fazenda_id, lote_origem_id, lote_id, categoria_codigo, suplemento_id)
SELECT x.id, x."fazendaId", x."loteOrigemId", x."loteId", x."categoriaCodigo", x."suplementoId"
FROM ${registros(
    'suplementosAtuaisDeLote',
    'id uuid, "fazendaId" uuid, "loteOrigemId" uuid, "loteId" uuid, "categoriaCodigo" text, "suplementoId" uuid',
  )}
ON CONFLICT DO NOTHING;

INSERT INTO central.usuario (id, nome, email, tipo, dois_fatores_obrigatorio)
SELECT x.id, x.nome, x.email, 'maxima', true FROM ${registros('usuarios', 'id uuid, nome text, email text')}
ON CONFLICT DO NOTHING;

INSERT INTO central.equipe_maxima (id, usuario_id, papel)
SELECT x.id, x."usuarioId", 'consultor' FROM ${registros('equipe', 'id uuid, "usuarioId" uuid')}
ON CONFLICT DO NOTHING;

INSERT INTO central.atribuicao_cliente (id, cliente_id, consultor_id, tipo, inicio)
SELECT x.id, x."clienteId", x."consultorId", 'responsavel', x.inicio
FROM ${registros('atribuicoes', 'id uuid, "clienteId" uuid, "consultorId" uuid, inicio date')}
ON CONFLICT DO NOTHING;

INSERT INTO migracao.revisao_consultor AS r (id, perfil_origem_id, motivo, fazenda_id, usuario_id)
SELECT x.id, x."perfilOrigemId", x.motivo, x."fazendaId", x."usuarioId"
FROM ${registros('revisoesDeConsultor', 'id uuid, "perfilOrigemId" uuid, motivo text, "fazendaId" uuid, "usuarioId" uuid')}
ON CONFLICT (perfil_origem_id) DO UPDATE SET motivo = EXCLUDED.motivo, fazenda_id = EXCLUDED.fazenda_id, usuario_id = EXCLUDED.usuario_id
WHERE r.resolvida_em IS NULL
  AND (r.motivo, r.fazenda_id, r.usuario_id) IS DISTINCT FROM (EXCLUDED.motivo, EXCLUDED.fazenda_id, EXCLUDED.usuario_id);

UPDATE migracao.revisao_consultor SET resolvida_em = now()
WHERE resolvida_em IS NULL
  AND perfil_origem_id IN (SELECT jsonb_array_elements_text(plano -> 'perfisResolvidos')::uuid FROM pg_temp.importacao);

INSERT INTO migracao.de_para (id, tabela_origem, id_origem, tabela_destino, id_destino, execucao_id)
SELECT x."idDestino", x."tabelaOrigem", x."idOrigem", x."tabelaDestino", x."idDestino", ${literal(execucao.id)}
FROM ${registros('dePara', '"tabelaOrigem" text, "idOrigem" uuid, "tabelaDestino" text, "idDestino" uuid')}
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE conferencia ON COMMIT DROP AS
WITH importaveis AS (
  SELECT 'farms' AS tabela, f.id FROM public.farms f
  UNION ALL
  SELECT 'retiros', r.id FROM public.retiros r JOIN public.farms f ON f.id = r.farm_id
  UNION ALL
  SELECT 'pastures', p.id FROM public.pastures p
  JOIN public.retiros r ON r.id = p.retiro_id JOIN public.farms f ON f.id = r.farm_id
  UNION ALL
  SELECT 'lots', l.id FROM public.lots l
  JOIN public.pastures p ON p.id = l.pasture_id JOIN public.retiros r ON r.id = p.retiro_id AND r.farm_id = l.farm_id
  JOIN public.farms f ON f.id = r.farm_id
  WHERE l.arquivado_em IS NULL
  UNION ALL
  SELECT 'supplements', s.id FROM public.supplements s JOIN public.farms f ON f.id = s.farm_id WHERE btrim(s.name) <> ''
  UNION ALL
  SELECT 'supplement_ingredients', i.id FROM public.supplement_ingredients i JOIN public.farms f ON f.id = i.farm_id
  WHERE btrim(i.name) <> ''
  UNION ALL
  SELECT 'supplement_formulas', sf.id FROM public.supplement_formulas sf
  JOIN public.supplements s ON s.id = sf.supplement_id AND btrim(s.name) <> ''
  JOIN public.supplement_ingredients i ON i.id = sf.ingredient_id AND i.farm_id = s.farm_id AND btrim(i.name) <> ''
  JOIN public.farms f ON f.id = s.farm_id
  WHERE sf.inclusion_pct > 0 AND sf.inclusion_pct <= 100 AND round(sf.inclusion_pct / 100, 6) > 0
),
destino AS (
  SELECT d.tabela_origem AS tabela, d.id_origem AS id, d.id_destino
  FROM migracao.de_para d
  WHERE (d.tabela_origem, d.tabela_destino) IN (('farms', 'fazenda'), ('retiros', 'retiro'), ('pastures', 'pasto'), ('lots', 'lote'),
    ('supplements', 'suplemento'), ('supplement_ingredients', 'insumo_fazenda'), ('supplement_formulas', 'formula_ingrediente'))
)
SELECT i.tabela, count(*) AS origem, count(d.id) AS importados,
       count(*) FILTER (WHERE i.tabela = 'pastures' AND d.id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM central.pasto_parametro pp WHERE pp.pasto_id = d.id_destino)) AS sem_parametro
FROM importaveis i LEFT JOIN destino d ON d.tabela = i.tabela AND d.id = i.id
GROUP BY i.tabela;

DO $conferir$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_temp.conferencia WHERE origem <> importados) THEN
    RAISE EXCEPTION 'C1: as contagens de fazendas, retiros, pastos, lotes ativos, suplementos, insumos e inclusões não batem com a origem';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM ${registros('lotes', 'id uuid')}
    JOIN migracao.de_para d ON d.tabela_destino = 'lote' AND d.id_destino = x.id
    JOIN public.lots l ON l.id = d.id_origem
    WHERE greatest(coalesce(l.animal_count, 0), 0) IS DISTINCT FROM (
      SELECT sum(c.cabecas) FROM central.lote_composicao c WHERE c.lote_id = x.id)
  ) THEN
    RAISE EXCEPTION 'C3: as cabeças de um lote importado não batem com animal_count da origem';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.role = 'controller'
      AND NOT EXISTS (SELECT 1 FROM migracao.de_para d
                      WHERE d.tabela_origem = 'profiles' AND d.tabela_destino = 'usuario' AND d.id_origem = p.id)
      AND NOT EXISTS (SELECT 1 FROM migracao.revisao_consultor r WHERE r.perfil_origem_id = p.id)
      AND NOT (p.farm_id IS NULL AND EXISTS (SELECT 1 FROM central.usuario u WHERE u.id = p.id AND u.tipo = 'maxima'))
  ) THEN
    RAISE EXCEPTION 'C7: um perfil controller não virou consultor nem foi para a revisão';
  END IF;
  IF EXISTS (
    SELECT 1 FROM migracao.de_para d JOIN public.profiles p ON p.id = d.id_origem
    WHERE d.tabela_origem = 'profiles' AND d.execucao_id = ${literal(execucao.id)} AND p.role IS DISTINCT FROM 'controller'
  ) THEN
    RAISE EXCEPTION 'D-910: um perfil de fazenda entrou no núcleo';
  END IF;
END
$conferir$;

UPDATE migracao.execucao SET
  situacao = 'concluida',
  terminada_em = clock_timestamp(),
  contagens = jsonb_build_object(
    'origem', (SELECT jsonb_object_agg(c.tabela, c.origem) FROM pg_temp.conferencia c),
    'importados', (SELECT jsonb_object_agg(c.tabela, c.importados) FROM pg_temp.conferencia c),
    'pastos_sem_parametro', (SELECT coalesce(sum(c.sem_parametro), 0) FROM pg_temp.conferencia c),
    'cabecas', (SELECT jsonb_build_object(
      'origem', coalesce(sum(greatest(coalesce(l.animal_count, 0), 0)), 0),
      'importadas', coalesce(sum((SELECT sum(c.cabecas) FROM central.lote_composicao c WHERE c.lote_id = d.id_destino)), 0),
      'sem_pasto', coalesce(sum(greatest(coalesce(l.animal_count, 0), 0)) FILTER (WHERE d.id_destino IS NULL), 0))
      FROM public.lots l
      JOIN migracao.de_para df ON df.tabela_origem = 'farms' AND df.tabela_destino = 'fazenda' AND df.id_origem = l.farm_id
      LEFT JOIN migracao.de_para d ON d.tabela_origem = 'lots' AND d.tabela_destino = 'lote' AND d.id_origem = l.id
      WHERE l.arquivado_em IS NULL),
    'lotes_a_revisar', (SELECT count(*) FROM migracao.revisao_categoria_lote r WHERE r.revisor_id IS NULL AND r.motivo = 'categoria'),
    'lotes_sem_local', (SELECT count(*) FROM migracao.revisao_categoria_lote r WHERE r.revisor_id IS NULL AND r.motivo = 'sem_local'),
    'nutricao', (SELECT jsonb_build_object(
      'suplementos_sem_tipo', count(*) FILTER (WHERE s.tipo IS NULL),
      'suplementos_sem_consumo', count(*) FILTER (WHERE s.consumo_referencia_g IS NULL),
      'suplementos_sem_embalagem', count(*) FILTER (WHERE NOT EXISTS (
        SELECT 1 FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo)),
      'insumos_sem_preco', (SELECT count(*) FROM migracao.de_para di JOIN central.insumo_fazenda i ON i.id = di.id_destino
        WHERE di.tabela_destino = 'insumo_fazenda' AND i.custo_kg IS NULL),
      'lotes_com_suplemento_atual', (SELECT count(*) FROM migracao.suplemento_atual_lote))
      FROM migracao.de_para ds JOIN central.suplemento s ON s.id = ds.id_destino WHERE ds.tabela_destino = 'suplemento'),
    'equipe', jsonb_build_object(
      'controllers', (SELECT count(*) FROM public.profiles p WHERE p.role = 'controller'),
      'consultores', (SELECT count(*) FROM migracao.de_para d WHERE d.tabela_origem = 'profiles' AND d.tabela_destino = 'usuario'),
      'responsaveis', (SELECT count(*) FROM migracao.de_para d
                       WHERE d.tabela_origem = 'profiles' AND d.tabela_destino = 'atribuicao_cliente'),
      'em_revisao', (SELECT count(*) FROM migracao.revisao_consultor r WHERE r.resolvida_em IS NULL),
      'revisao_por_motivo', (SELECT coalesce(jsonb_object_agg(x.motivo, x.total), '{}'::jsonb) FROM (
        SELECT r.motivo, count(*) AS total FROM migracao.revisao_consultor r WHERE r.resolvida_em IS NULL GROUP BY r.motivo) x),
      'perfis_de_fazenda_fora_do_nucleo', (SELECT count(*) FROM public.profiles p WHERE p.role IS DISTINCT FROM 'controller')),
    'fora_da_importacao', ${literal(JSON.stringify(plano.foraDaImportacao))}::jsonb,
    'criados', ${literal(JSON.stringify(criados))}::jsonb${execucao.aprovacao ? `,\n    'aprovacao', ${literal(execucao.aprovacao)}` : ''}
  )
WHERE id = ${literal(execucao.id)};

SELECT contagens FROM migracao.execucao WHERE id = ${literal(execucao.id)};
`;
}

export function registroDeFalha({ execucao, motivo }) {
  return `INSERT INTO migracao.execucao (id, ambiente, executada_por, versao_script, situacao, terminada_em, erro)
VALUES (${literal(execucao.id)}, ${literal(execucao.ambiente)}, ${literal(execucao.executadaPor)}, ${literal(VERSAO_DO_IMPORTADOR)},
  'falhou', clock_timestamp(), ${literal(motivo)});
`;
}
