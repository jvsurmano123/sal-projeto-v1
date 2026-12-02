export const VERSAO_DO_IMPORTADOR = '320.1';

export const literal = (texto) => `'${String(texto).replaceAll("'", "''")}'`;

const lista = (consulta) => `coalesce((${consulta}), '[]'::json)`;

export function consultaDeLeitura(autorEmail) {
  return `SET TRANSACTION READ ONLY;
SET LOCAL search_path = '';
SELECT json_build_object(
  'autorId', (SELECT u.id FROM central.usuario u
              WHERE lower(u.email) = lower(${literal(autorEmail)}) AND u.tipo = 'maxima' AND u.ativo),
  'fazendas', ${lista(`SELECT json_agg(json_build_object('id', f.id, 'nome', f.name) ORDER BY f.id) FROM public.farms f`)},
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
               FROM migracao.de_para d WHERE d.tabela_origem IN ('farms', 'retiros', 'pastures')`)},
  'forrageiras', coalesce((SELECT json_object_agg(f.codigo, f.id) FROM central.forrageira f
                 WHERE f.padrao_versao_id = (SELECT v.id FROM central.padrao_versao v
                   WHERE v.tipo = 'forrageiras' AND v.estado = 'publicada' AND v.vigente_desde <= current_date
                   ORDER BY v.numero DESC LIMIT 1)), '{}'::json),
  'revisoesDePasto', ${lista(`SELECT json_agg(json_build_object('pastoOrigemId', r.pasto_origem_id,
                 'forrageiraCodigo', r.forrageira_codigo, 'aeeFracao', r.aee_fracao, 'revisado', r.revisor_id IS NOT NULL))
               FROM migracao.revisao_forrageira_pasto r`)},
  'pastosComParametro', ${lista(`SELECT json_agg(DISTINCT pp.pasto_id) FROM central.pasto_parametro pp`)}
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
),
destino AS (
  SELECT d.tabela_origem AS tabela, d.id_origem AS id, d.id_destino
  FROM migracao.de_para d
  WHERE (d.tabela_origem, d.tabela_destino) IN (('farms', 'fazenda'), ('retiros', 'retiro'), ('pastures', 'pasto'))
)
SELECT i.tabela, count(*) AS origem, count(d.id) AS importados,
       count(*) FILTER (WHERE i.tabela = 'pastures' AND d.id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM central.pasto_parametro pp WHERE pp.pasto_id = d.id_destino)) AS sem_parametro
FROM importaveis i LEFT JOIN destino d ON d.tabela = i.tabela AND d.id = i.id
GROUP BY i.tabela;

DO $conferir$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_temp.conferencia WHERE origem <> importados) THEN
    RAISE EXCEPTION 'C1: as contagens de fazendas, retiros e pastos não batem com a origem';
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
