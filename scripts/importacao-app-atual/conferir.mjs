const lista = (consulta) => `coalesce((${consulta}), '[]'::json)`;

const FAZENDAS_IMPORTADAS = `SELECT d.id_origem, f.id, f.nome FROM migracao.de_para d JOIN central.fazenda f ON f.id = d.id_destino
  WHERE d.tabela_origem = 'farms' AND d.tabela_destino = 'fazenda'`;

const CABECAS_DA_ORIGEM = 'greatest(coalesce(l.animal_count, 0), 0)';

export function consultaDaConferencia() {
  return `SET TRANSACTION READ ONLY;
SET LOCAL search_path = '';
WITH fazendas AS (${FAZENDAS_IMPORTADAS})
SELECT json_build_object(
  'estrutura', json_build_array(
    json_build_object('tabela', 'fazendas',
      'origem', (SELECT count(*) FROM public.farms),
      'importados', (SELECT count(*) FROM fazendas)),
    json_build_object('tabela', 'retiros',
      'origem', (SELECT count(*) FROM public.retiros r JOIN public.farms f ON f.id = r.farm_id),
      'importados', (SELECT count(*) FROM migracao.de_para d JOIN central.retiro r ON r.id = d.id_destino
                     WHERE d.tabela_origem = 'retiros' AND d.tabela_destino = 'retiro')),
    json_build_object('tabela', 'pastos',
      'origem', (SELECT count(*) FROM public.pastures p JOIN public.retiros r ON r.id = p.retiro_id JOIN public.farms f ON f.id = r.farm_id),
      'importados', (SELECT count(*) FROM migracao.de_para d JOIN central.pasto p ON p.id = d.id_destino
                     WHERE d.tabela_origem = 'pastures' AND d.tabela_destino = 'pasto'))),
  'cabecasPorFazenda', ${lista(`SELECT json_agg(json_build_object(
      'fazendaId', fz.id,
      'origem', (SELECT coalesce(sum(${CABECAS_DA_ORIGEM}), 0) FROM public.lots l WHERE l.farm_id = fz.id_origem AND l.arquivado_em IS NULL),
      'importadas', (SELECT coalesce(sum(c.cabecas), 0) FROM migracao.de_para d JOIN central.lote lo ON lo.id = d.id_destino
                     JOIN central.lote_composicao c ON c.lote_id = lo.id
                     WHERE d.tabela_origem = 'lots' AND d.tabela_destino = 'lote' AND lo.fazenda_id = fz.id),
      'emRevisaoSemPasto', (SELECT coalesce(sum(${CABECAS_DA_ORIGEM}), 0) FROM public.lots l
                     WHERE l.farm_id = fz.id_origem AND l.arquivado_em IS NULL
                       AND NOT EXISTS (SELECT 1 FROM migracao.de_para d WHERE d.tabela_origem = 'lots' AND d.id_origem = l.id)
                       AND EXISTS (SELECT 1 FROM migracao.revisao_categoria_lote r
                                   WHERE r.lote_origem_id = l.id AND r.motivo = 'sem_local'))) ORDER BY fz.nome, fz.id)
    FROM fazendas fz`)},
  'lotes', ${lista(`SELECT json_agg(json_build_object(
      'fazendaId', lo.fazenda_id, 'codigo', lo.codigo, 'nome', lo.nome,
      'origem', (SELECT ${CABECAS_DA_ORIGEM} FROM public.lots l WHERE l.id = d.id_origem),
      'composicao', (SELECT sum(c.cabecas) FROM central.lote_composicao c WHERE c.lote_id = lo.id),
      'evento', (SELECT sum((x ->> 'cabecas')::int) FROM central.evento e
                 CROSS JOIN jsonb_array_elements(e.payload -> 'composicao') x WHERE e.id = lo.criado_por_evento_id))
      ORDER BY lo.fazenda_id, lo.codigo)
    FROM migracao.de_para d JOIN central.lote lo ON lo.id = d.id_destino
    WHERE d.tabela_origem = 'lots' AND d.tabela_destino = 'lote'`)},
  'integridade', json_build_object(
    'lotesAtivosSemComposicao', (SELECT count(*) FROM central.lote lo WHERE lo.situacao = 'ativo'
      AND NOT EXISTS (SELECT 1 FROM central.lote_composicao c WHERE c.lote_id = lo.id)),
    'registrosSemFazenda', (SELECT count(*) FROM migracao.de_para d
      LEFT JOIN (
        SELECT 'retiro' AS tabela, id, fazenda_id FROM central.retiro
        UNION ALL SELECT 'pasto', id, fazenda_id FROM central.pasto
        UNION ALL SELECT 'lote', id, fazenda_id FROM central.lote
        UNION ALL SELECT 'suplemento', id, fazenda_id FROM central.suplemento
        UNION ALL SELECT 'insumo_fazenda', id, fazenda_id FROM central.insumo_fazenda
      ) x ON x.tabela = d.tabela_destino AND x.id = d.id_destino
      WHERE d.tabela_destino IN ('retiro', 'pasto', 'lote', 'suplemento', 'insumo_fazenda')
        AND (x.id IS NULL OR NOT EXISTS (SELECT 1 FROM fazendas fz WHERE fz.id = x.fazenda_id))),
    'eventosNoFuturo', (SELECT count(*) FROM central.evento e JOIN central.fazenda f ON f.id = e.fazenda_id
      WHERE e.dia_fato > (now() AT TIME ZONE f.fuso)::date)),
  'execucoes', ${lista(`SELECT json_agg(json_build_object('importados', x.contagens -> 'importados', 'criados', x.contagens -> 'criados',
      'cabecas', x.contagens -> 'cabecas') ORDER BY x.iniciada_em DESC)
    FROM (SELECT * FROM migracao.execucao WHERE situacao = 'concluida' ORDER BY iniciada_em DESC LIMIT 2) x`)},
  'foraDaImportacao', coalesce((SELECT e.contagens -> 'fora_da_importacao' FROM migracao.execucao e
    WHERE e.situacao = 'concluida' ORDER BY e.iniciada_em DESC LIMIT 1), '{}'::jsonb),
  'fazendas', ${lista(`SELECT json_agg(json_build_object(
      'id', fz.id, 'nome', fz.nome, 'pesoDoSacoKg', ff.bag_weight_kg,
      'retiros', (SELECT count(*) FROM central.retiro r WHERE r.fazenda_id = fz.id),
      'pastos', (SELECT count(*) FROM central.pasto p WHERE p.fazenda_id = fz.id),
      'lotes', (SELECT count(*) FROM central.lote lo WHERE lo.fazenda_id = fz.id AND lo.situacao = 'ativo'),
      'cabecas', (SELECT coalesce(sum(c.cabecas), 0) FROM central.lote_composicao c
                  JOIN central.lote lo ON lo.id = c.lote_id AND lo.situacao = 'ativo' WHERE lo.fazenda_id = fz.id),
      'suplementos', (SELECT count(*) FROM central.suplemento s WHERE s.fazenda_id = fz.id),
      'suplementosSemEmbalagem', (SELECT count(*) FROM central.suplemento s WHERE s.fazenda_id = fz.id
                  AND NOT EXISTS (SELECT 1 FROM central.embalagem e WHERE e.suplemento_id = s.id AND e.ativo)),
      'insumos', (SELECT count(*) FROM central.insumo_fazenda i WHERE i.fazenda_id = fz.id),
      'lotesArquivados', (SELECT count(*) FROM public.lots l WHERE l.farm_id = fz.id_origem AND l.arquivado_em IS NOT NULL))
      ORDER BY fz.nome, fz.id)
    FROM fazendas fz JOIN public.farms ff ON ff.id = fz.id_origem`)},
  'lotesSemCategoria', ${lista(`SELECT json_agg(json_build_object('fazendaId', r.fazenda_id, 'codigo', lo.codigo, 'nome', lo.nome,
      'cabecas', r.cabecas, 'categoriaNoAppAtual', r.texto_origem) ORDER BY lo.codigo)
    FROM migracao.revisao_categoria_lote r
    JOIN migracao.de_para d ON d.tabela_origem = 'lots' AND d.tabela_destino = 'lote' AND d.id_origem = r.lote_origem_id
    JOIN central.lote lo ON lo.id = d.id_destino
    WHERE r.motivo = 'categoria' AND r.revisor_id IS NULL`)},
  'lotesSemPasto', ${lista(`SELECT json_agg(json_build_object('fazendaId', r.fazenda_id, 'nome', l.name, 'cabecas', r.cabecas)
      ORDER BY l.name, l.id)
    FROM migracao.revisao_categoria_lote r JOIN public.lots l ON l.id = r.lote_origem_id
    WHERE r.motivo = 'sem_local' AND r.revisor_id IS NULL`)},
  'pastosSemForrageira', ${lista(`SELECT json_agg(json_build_object('fazendaId', r.fazenda_id, 'nome', p.nome, 'retiro', rt.nome,
      'capimNoAppAtual', nullif(btrim(coalesce(po.grass_species, po.grass_type, '')), ''),
      'forrageiraSugerida', r.forrageira_codigo, 'temAee', r.aee_fracao IS NOT NULL) ORDER BY rt.nome, p.nome)
    FROM migracao.revisao_forrageira_pasto r
    JOIN migracao.de_para d ON d.tabela_origem = 'pastures' AND d.tabela_destino = 'pasto' AND d.id_origem = r.pasto_origem_id
    JOIN central.pasto p ON p.id = d.id_destino JOIN central.retiro rt ON rt.id = p.retiro_id
    LEFT JOIN public.pastures po ON po.id = r.pasto_origem_id
    WHERE r.revisor_id IS NULL`)},
  'insumosSemCusto', ${lista(`SELECT json_agg(json_build_object('fazendaId', i.fazenda_id, 'nome', i.nome) ORDER BY i.nome)
    FROM migracao.de_para d JOIN central.insumo_fazenda i ON i.id = d.id_destino
    WHERE d.tabela_destino = 'insumo_fazenda' AND i.custo_kg IS NULL`)},
  'suplementosSemTipo', ${lista(`SELECT json_agg(json_build_object('fazendaId', s.fazenda_id, 'nome', s.nome) ORDER BY s.nome)
    FROM migracao.de_para d JOIN central.suplemento s ON s.id = d.id_destino
    WHERE d.tabela_destino = 'suplemento' AND s.tipo IS NULL`)},
  'consultoresEmRevisao', ${lista(`SELECT json_agg(json_build_object('fazendaId', x.fazenda_id, 'motivo', x.motivo, 'total', x.total)
      ORDER BY x.motivo)
    FROM (SELECT r.fazenda_id, r.motivo, count(*) AS total FROM migracao.revisao_consultor r
          WHERE r.resolvida_em IS NULL GROUP BY r.fazenda_id, r.motivo) x`)}
);
`;
}

const ok = (codigo, nome, detalhe) => ({ codigo, nome, ok: true, detalhe, divergencias: [] });
const falhou = (codigo, nome, detalhe, divergencias = []) => ({ codigo, nome, ok: false, detalhe, divergencias });

function conferirEstrutura(estrutura) {
  const nome = 'fazendas, retiros e pastos importados = origem';
  const resumo = estrutura.map(({ tabela, origem, importados }) => `${tabela} ${importados} de ${origem}`).join(' · ');
  const divergentes = estrutura.filter(({ origem, importados }) => origem !== importados);
  if (divergentes.length === 0) return ok('C1', nome, resumo);
  return falhou(
    'C1',
    nome,
    resumo,
    divergentes.map(({ tabela, origem, importados }) => `${tabela}: ${importados} no central, ${origem} na origem`),
  );
}

function conferirCabecasPorFazenda(cabecasPorFazenda, nomeDaFazenda) {
  const nome = 'cabeças por fazenda: lotes importados + lotes sem pasto em revisão = origem';
  const divergentes = cabecasPorFazenda.filter((f) => f.importadas + f.emRevisaoSemPasto !== f.origem);
  const resumo = `${cabecasPorFazenda.length - divergentes.length} de ${cabecasPorFazenda.length} fazendas batem`;
  if (divergentes.length === 0) return ok('C2', nome, resumo);
  return falhou(
    'C2',
    nome,
    resumo,
    divergentes.map(
      (f) =>
        `${nomeDaFazenda(f.fazendaId)}: ${f.importadas} importadas + ${f.emRevisaoSemPasto} sem pasto, ${f.origem} na origem`,
    ),
  );
}

function conferirCabecasPorLote(lotes, nomeDaFazenda) {
  const nome = 'cabeças por lote: composição e lote_criado = animal_count da origem';
  const divergentes = lotes.filter((l) => l.composicao !== l.origem || l.evento !== l.origem);
  const resumo = `${lotes.length - divergentes.length} de ${lotes.length} lotes batem`;
  if (divergentes.length === 0) return ok('C3', nome, resumo);
  return falhou(
    'C3',
    nome,
    resumo,
    divergentes.map(
      (l) =>
        `${nomeDaFazenda(l.fazendaId)} · ${l.codigo} ${l.nome}: composição ${l.composicao ?? 'vazia'}, ` +
        `lote_criado ${l.evento ?? 'vazio'}, origem ${l.origem ?? 'apagado'}`,
    ),
  );
}

function conferirIntegridade({ lotesAtivosSemComposicao, registrosSemFazenda, eventosNoFuturo }) {
  const nome = 'integridade: nenhum lote ativo sem composição, nenhum registro sem fazenda, nenhum dia de fato no futuro';
  const resumo =
    `${lotesAtivosSemComposicao} lotes ativos sem composição · ${registrosSemFazenda} registros sem fazenda` +
    ` · ${eventosNoFuturo} eventos no futuro`;
  if (lotesAtivosSemComposicao + registrosSemFazenda + eventosNoFuturo === 0) return ok('C9', nome, resumo);
  return falhou('C9', nome, resumo);
}

const totalCriado = (criados) => Object.values(criados ?? {}).reduce((soma, total) => soma + Number(total), 0);

const mesmoConteudo = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));

function ordenar(valor) {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.keys(valor)
      .sort()
      .map((chave) => [chave, ordenar(valor[chave])]),
  );
}

function conferirIdempotencia(execucoes) {
  const nome = 'duas execuções seguidas iguais: a última não criou nada e importou o mesmo';
  if (execucoes.length < 2) {
    return falhou('C10', nome, `${execucoes.length} execução concluída; rode a importação duas vezes antes de conferir`);
  }
  const [ultima, anterior] = execucoes;
  const criados = totalCriado(ultima.criados);
  const iguais = mesmoConteudo(ultima.importados, anterior.importados) && mesmoConteudo(ultima.cabecas, anterior.cabecas);
  const resumo = `a última execução criou ${criados} registros; contagens ${iguais ? 'iguais' : 'diferentes'} da anterior`;
  if (criados === 0 && iguais) return ok('C10', nome, resumo);
  return falhou('C10', nome, `${resumo}; rode de novo até duas execuções seguidas baterem`);
}

export function conferirImportacao(lido) {
  const nomes = new Map(lido.fazendas.map((fazenda) => [fazenda.id, fazenda.nome]));
  const nomeDaFazenda = (id) => nomes.get(id) ?? 'fazenda fora do de-para';
  return [
    conferirEstrutura(lido.estrutura),
    conferirCabecasPorFazenda(lido.cabecasPorFazenda, nomeDaFazenda),
    conferirCabecasPorLote(lido.lotes, nomeDaFazenda),
    conferirIntegridade(lido.integridade),
    conferirIdempotencia(lido.execucoes),
  ];
}
