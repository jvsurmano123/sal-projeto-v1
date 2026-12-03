import type {
  DadosDosDetalhesDeLoteDaTelaDeRebanho,
  DetalheDoLoteDaTelaDeRebanho,
  LoteDaTelaDeRebanho,
} from '@central/aplicacao';
import { LOTES_ATIVOS_ORDENADOS } from './lotes.ts';

const DETALHE_DO_L08: DetalheDoLoteDaTelaDeRebanho = {
  loteId: 'L-08',
  descricao: 'Retiro Mata · Pasto Mata 02 (186 ha) · criado em 14/02/2026 · 2 cochos',
  indicadores: [
    { rotulo: 'Cabeças', valor: '710', detalhe: '412 vacas · 292 bezerros · 6 não classif.', estimado: 'nao' },
    { rotulo: 'Unidades animais', valor: '≈ 512 UA', detalhe: 'estimado pela tabela de categoria', estimado: 'sim' },
    { rotulo: 'Peso médio · vacas', valor: '452 kg', detalhe: 'pesagem 30/11 · bezerros sem pesagem', estimado: 'nao' },
    { rotulo: 'Demanda de suplemento · 7 dias', valor: '844 kg', detalhe: '29 sacos de 30 kg', estimado: 'nao' },
    { rotulo: 'Mortes no período', valor: '3', detalhe: '2 bezerros · 1 vaca', estimado: 'nao' },
  ],
  composicao: [
    { categoria: 'Vaca', sexo: 'Fêmea', era: '2019–2021', raca: 'Nelore', cabecas: 380, pesoKg: 455 },
    { categoria: 'Vaca', sexo: 'Fêmea', era: '2020', raca: 'Angus × Nelore', cabecas: 32, pesoKg: 418 },
    { categoria: 'Bezerro ao pé', sexo: 'Macho', era: '09/2026', raca: 'Nelore', cabecas: 152, pesoKg: null },
    { categoria: 'Bezerro ao pé', sexo: 'Fêmea', era: '09/2026', raca: 'Nelore', cabecas: 140, pesoKg: null },
  ],
  naoClassificadas: 6,
  aviso:
    '228 bezerros já têm idade de desmama (era 09/2026 → desmama em mar/2027). 2 mortes de bezerros sem raça e sexo informados não foram descontadas de nenhuma linha.',
  cochos: [
    {
      cocho: 'Cocho geral Mata 02',
      suplemento: 'Mineral Máxima 80',
      atende: 'Vaca · 412 cab',
      alvoGramas: 90,
      sacos: 9,
    },
    {
      cocho: 'Creep privativo',
      suplemento: 'Creep Recria 0,3%',
      atende: 'Bezerro ao pé · 292 cab',
      alvoGramas: 300,
      sacos: 20,
    },
  ],
  gmd: [
    {
      rotulo: 'GMD de período · vacas',
      detalhe: '15/10 → 30/11 · 46 dias · 441 → 452 kg',
      valor: '0,24 kg/dia',
      semValor: '',
    },
    {
      rotulo: 'GMD de período · bezerros',
      detalhe: 'precisa de duas pesagens',
      valor: null,
      semValor: 'sem pesagem',
    },
    {
      rotulo: 'GMD de ciclo',
      detalhe: 'entrada 14/02/2026 · 438 kg · calculado na saída',
      valor: null,
      semValor: 'na saída',
    },
  ],
  linhaDoTempo: [
    { quando: '30/11', texto: 'Pesagem das vacas · 412 cab · 452 kg', alerta: 'nao' },
    { quando: '22/11', texto: 'Morte · 1 bezerro · tristeza parasitária', alerta: 'nao' },
    { quando: '04/11', texto: 'Consumo de outubro: 81 g/cab/dia (alvo 90)', alerta: 'sim' },
    { quando: 'set', texto: 'Nascimentos · 294 (153 M · 141 F)', alerta: 'nao' },
    { quando: '15/08', texto: 'Sanitário · vacina aftosa · 412 cab', alerta: 'nao' },
    { quando: '14/02', texto: 'Transferência de Barreiro 04 → Mata 02', alerta: 'nao' },
  ],
};

function detalheGenerico(lote: LoteDaTelaDeRebanho): DetalheDoLoteDaTelaDeRebanho {
  const estimada = lote.uaEstimada === 'sim';
  return {
    loteId: lote.id,
    descricao: `Retiro ${lote.retiro} · Pasto ${lote.pasto}`,
    indicadores: [
      { rotulo: 'Cabeças', valor: lote.cabecas.toLocaleString('pt-BR'), detalhe: lote.composicao, estimado: 'nao' },
      {
        rotulo: 'Unidades animais',
        valor: `${estimada ? '≈ ' : ''}${lote.ua.toLocaleString('pt-BR')} UA`,
        detalhe: estimada ? 'estimado pela tabela de categoria' : 'pesagem recente',
        estimado: lote.uaEstimada,
      },
      {
        rotulo: 'Peso médio',
        valor: lote.pesoKg === null ? 'sem pesagem' : `${lote.pesoKg.toLocaleString('pt-BR')} kg`,
        detalhe: lote.pesagemEm === null ? 'lance uma pesagem' : `pesagem ${lote.pesagemEm}`,
        estimado: 'nao',
      },
    ],
    composicao: [
      {
        categoria: lote.categoria,
        sexo: '—',
        era: '—',
        raca: 'Nelore',
        cabecas: lote.cabecas,
        pesoKg: lote.pesoKg,
      },
    ],
    naoClassificadas: 0,
    aviso: null,
    cochos: [],
    gmd: [
      { rotulo: 'GMD de período', detalhe: 'precisa de duas pesagens', valor: null, semValor: 'sem pesagem' },
      { rotulo: 'GMD de ciclo', detalhe: 'calculado na saída', valor: null, semValor: 'na saída' },
    ],
    linhaDoTempo: [
      { quando: lote.criadoEm.split('-').reverse().slice(0, 2).join('/'), texto: 'Lote criado', alerta: 'nao' },
    ],
  };
}

export const DETALHES_DOS_LOTES: DadosDosDetalhesDeLoteDaTelaDeRebanho = {
  lotes: LOTES_ATIVOS_ORDENADOS,
  detalhes: LOTES_ATIVOS_ORDENADOS.map((lote) => (lote.id === 'L-08' ? DETALHE_DO_L08 : detalheGenerico(lote))),
};
