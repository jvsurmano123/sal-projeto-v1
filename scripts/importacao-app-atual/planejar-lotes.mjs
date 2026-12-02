export const CATEGORIA_A_REVISAR = 'a_revisar';

export const IDADE_DE_REFERENCIA_EM_MESES = {
  bezerro_mamando: 5,
  bezerra_mamando: 5,
  bezerro_desmamado: 9,
  bezerra_desmamada: 9,
  garrote: 16,
  tourinho: 17,
  novilha: 18,
  novilha_erada: 28,
  boi_magro: 28,
  boi_terminacao: 34,
  primipara: 36,
  rufiao: 36,
  vaca_com_cria: 60,
  vaca_prenhe: 60,
  vaca_solteira: 60,
  touro: 60,
  vaca_descarte: 108,
  touro_descarte: 108,
  a_revisar: 24,
};

const SEXOS = new Set(['macho', 'femea']);
const CASAS_DO_PESO = 1000;

export function diaDaFazenda(instante, fuso) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(instante),
  );
}

export function eraEstimada(hoje, codigoDaCategoria) {
  const idade = IDADE_DE_REFERENCIA_EM_MESES[codigoDaCategoria] ?? IDADE_DE_REFERENCIA_EM_MESES[CATEGORIA_A_REVISAR];
  const [ano, mes] = hoje.split('-').map(Number);
  const meses = ano * 12 + (mes - 1) - idade;
  return `${Math.floor(meses / 12)}-${String((meses % 12) + 1).padStart(2, '0')}-01`;
}

export function pesoImportado(averageWeightKg) {
  const peso = typeof averageWeightKg === 'string' ? Number(averageWeightKg) : averageWeightKg;
  return typeof peso === 'number' && Number.isFinite(peso) && peso > 0
    ? Math.round(peso * CASAS_DO_PESO) / CASAS_DO_PESO
    : null;
}

export function sexoDaComposicao(sexoDaOrigem, sexoDaCategoria) {
  const sexo = typeof sexoDaOrigem === 'string' ? sexoDaOrigem.trim().toLowerCase() : null;
  if (SEXOS.has(sexo)) return sexo;
  return sexoDaCategoria ?? null;
}

export const codigoDoLote = (numero) => `L-${String(numero).padStart(4, '0')}`;

const chaveDoDePara = (tabelaOrigem, idOrigem, tabelaDestino) => `${tabelaOrigem}:${idOrigem}:${tabelaDestino}`;

const cabecasDaOrigem = (animalCount) =>
  Number.isInteger(animalCount) && animalCount > 0 ? animalCount : 0;

const ordemDeCriacao = (a, b) =>
  String(a.criadoEm).localeCompare(String(b.criadoEm)) || String(a.id).localeCompare(String(b.id));

export function planejarImportacaoDosLotes({ origem, destino, autorId, gerarId, agora }) {
  const idDe = new Map(
    destino.ligacoes.map((ligacao) => [
      chaveDoDePara(ligacao.tabelaOrigem, ligacao.idOrigem, ligacao.tabelaDestino),
      ligacao.idDestino,
    ]),
  );
  const fazendaDoRetiro = new Map(origem.retiros.map((retiro) => [retiro.id, retiro.fazendaOrigemId]));
  const fazendaDoPasto = new Map(origem.pastos.map((pasto) => [pasto.id, fazendaDoRetiro.get(pasto.retiroOrigemId)]));
  const lotesComRevisao = new Set(destino.lotesComRevisao);
  const ultimoCodigo = new Map(Object.entries(destino.ultimoCodigoPorFazenda));
  const aRevisar = destino.categorias[CATEGORIA_A_REVISAR];

  const plano = {
    eventos: [],
    lotes: [],
    composicoes: [],
    revisoesDeLote: [],
    dePara: [],
    foraDaImportacao: { lotesSemFazenda: 0, lotesSemPasto: 0, cabecasSemPasto: 0 },
  };

  for (const lote of [...origem.lotes].sort(ordemDeCriacao)) {
    if (idDe.has(chaveDoDePara('lots', lote.id, 'lote'))) continue;
    const fazendaId = idDe.get(chaveDoDePara('farms', lote.fazendaOrigemId, 'fazenda'));
    if (!fazendaId) {
      plano.foraDaImportacao.lotesSemFazenda += 1;
      continue;
    }

    const cabecas = cabecasDaOrigem(lote.cabecas);
    const categoria = lote.categoriaCodigo ? destino.categorias[lote.categoriaCodigo] : undefined;
    const codigoDaCategoria = categoria && !categoria.tecnica ? lote.categoriaCodigo : CATEGORIA_A_REVISAR;
    const daCategoria = codigoDaCategoria === CATEGORIA_A_REVISAR ? aRevisar : categoria;
    const sexo = sexoDaComposicao(lote.sexo, daCategoria.sexo);

    const pastoId = idDe.get(chaveDoDePara('pastures', lote.pastoOrigemId, 'pasto'));
    const pastoNaMesmaFazenda = pastoId && fazendaDoPasto.get(lote.pastoOrigemId) === lote.fazendaOrigemId;

    const revisao = (motivo) => ({
      id: gerarId(`lots:${lote.id}:revisao_categoria_lote`),
      fazendaId,
      loteOrigemId: lote.id,
      motivo,
      textoOrigem: lote.categoriaTexto ?? null,
      categoriaCodigo: codigoDaCategoria === CATEGORIA_A_REVISAR ? null : codigoDaCategoria,
      sexo,
      cabecas,
    });

    if (!pastoNaMesmaFazenda) {
      plano.foraDaImportacao.lotesSemPasto += 1;
      plano.foraDaImportacao.cabecasSemPasto += cabecas;
      if (!lotesComRevisao.has(lote.id)) plano.revisoesDeLote.push(revisao('sem_local'));
      continue;
    }

    const fuso = destino.fusoPorFazenda[fazendaId];
    const hoje = diaDaFazenda(agora, fuso);
    const numero = (ultimoCodigo.get(fazendaId) ?? 0) + 1;
    ultimoCodigo.set(fazendaId, numero);

    const loteId = gerarId(`lots:${lote.id}:lote`);
    const eventoId = gerarId(`lots:${lote.id}:evento`);
    const composicaoId = gerarId(`lots:${lote.id}:lote_composicao`);
    const peso = pesoImportado(lote.pesoKg);
    const composicao = {
      id: composicaoId,
      fazendaId,
      loteId,
      categoriaId: daCategoria.id,
      sexo,
      era: eraEstimada(hoje, codigoDaCategoria),
      eraEstimada: true,
      cabecas,
      pesoMedioKg: peso,
      pesoData: peso === null ? null : hoje,
      pesoEstimado: peso !== null,
    };
    const codigo = codigoDoLote(numero);
    const nome = typeof lote.nome === 'string' && lote.nome.trim() !== '' ? lote.nome.trim() : codigo;

    plano.eventos.push({
      id: eventoId,
      fazendaId,
      diaFato: diaDaFazenda(lote.criadoEm, fuso),
      registradoEm: lote.criadoEm,
      autorId,
      payload: {
        codigo,
        nome,
        local_tipo: 'pasto',
        local_id: pastoId,
        composicao: [
          {
            categoria_id: composicao.categoriaId,
            sexo: composicao.sexo,
            era: composicao.era,
            era_estimada: true,
            cabecas,
            peso_medio_kg: peso,
            peso_data: composicao.pesoData,
            peso_estimado: composicao.pesoEstimado,
            peso_origem: peso === null ? null : 'app_atual',
          },
        ],
        origem: { sistema: 'app_atual', tabela: 'lots', id: lote.id },
      },
    });
    plano.lotes.push({ id: loteId, fazendaId, codigo, nome, localId: pastoId, eventoId });
    plano.composicoes.push(composicao);
    if (codigoDaCategoria === CATEGORIA_A_REVISAR && !lotesComRevisao.has(lote.id)) {
      plano.revisoesDeLote.push(revisao('categoria'));
    }
    for (const [tabelaDestino, idDestino] of [
      ['lote', loteId],
      ['evento', eventoId],
      ['lote_composicao', composicaoId],
    ]) {
      plano.dePara.push({ tabelaOrigem: 'lots', idOrigem: lote.id, tabelaDestino, idDestino });
    }
  }

  return plano;
}
