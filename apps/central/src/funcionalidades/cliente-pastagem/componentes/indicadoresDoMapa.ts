import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { formatarUaHa, percentualDoSuporte, situacaoDoPasto } from './situacaoDoPasto.ts';

export type IndicadorDoMapa = 'lotacao' | 'condicao' | 'invasoras' | 'descanso' | 'lote';

export const INDICADORES_DO_MAPA: readonly { readonly valor: IndicadorDoMapa; readonly rotulo: string }[] = [
  { valor: 'lotacao', rotulo: 'Lotação × suporte' },
  { valor: 'condicao', rotulo: 'Condição' },
  { valor: 'invasoras', rotulo: 'Invasoras' },
  { valor: 'descanso', rotulo: 'Descanso' },
  { valor: 'lote', rotulo: 'Lote / categoria' },
];

export const TITULO_DA_LEGENDA: Record<IndicadorDoMapa, string> = {
  lotacao: 'Lotação ÷ suporte',
  condicao: 'Condição do pasto',
  invasoras: 'Nível de infestação',
  descanso: 'Descanso',
  lote: 'Lote / categoria',
};

export type FaixaDoMapa = {
  readonly chave: string;
  readonly rotulo: string;
  readonly classes: string;
  readonly marca: string;
};

type Estilo = { readonly classes: string; readonly marca: string };

const OK: Estilo = { classes: 'fill-status-ok-soft stroke-status-ok', marca: '' };
const ATENCAO: Estilo = { classes: 'fill-status-warning-soft stroke-status-warning', marca: '▲ ' };
const CRITICO: Estilo = { classes: 'fill-status-danger-soft stroke-status-danger', marca: '✕ ' };
const INFO: Estilo = { classes: 'fill-status-info-soft stroke-status-info', marca: '' };
const NEUTRO: Estilo = {
  classes: 'fill-status-offline-soft stroke-status-offline [stroke-dasharray:1.2_0.8]',
  marca: '',
};
const ESTIMADO: Estilo = {
  classes: 'fill-status-estimated-soft stroke-status-estimated [stroke-dasharray:1.2_0.8]',
  marca: '≈ ',
};

const FAIXA = (chave: string, rotulo: string, estilo: Estilo): FaixaDoMapa => ({ chave, rotulo, ...estilo });

const FAIXAS_DA_LOTACAO: Record<string, FaixaDoMapa> = {
  sobrando: FAIXA('sobrando', 'Sobrando pasto < 70%', INFO),
  'na-meta': FAIXA('na-meta', 'Na meta 70–100%', OK),
  lotado: FAIXA('lotado', 'Lotado demais > 100%', CRITICO),
  estimado: FAIXA('estimado', '≈ Estimado (sem pesagem)', ESTIMADO),
  vedado: FAIXA('vedado', 'Vedado / descansando', NEUTRO),
  'sem-lote': FAIXA('sem-lote', 'Sem lote', NEUTRO),
};

const FAIXAS_DA_CONDICAO: Record<PastoDaTelaDePastagem['condicao'], FaixaDoMapa> = {
  boa: FAIXA('boa', 'Boa', OK),
  media: FAIXA('media', 'Média', ATENCAO),
  ruim: FAIXA('ruim', 'Ruim', CRITICO),
};

const CATEGORIAS = ['Garrotes', 'Vacas', 'Novilhas', 'Bois'];
const CLASSES_DAS_CATEGORIAS = [
  'fill-chart-1/20 stroke-chart-1',
  'fill-chart-2/20 stroke-chart-2',
  'fill-chart-3/20 stroke-chart-3',
  'fill-chart-4/20 stroke-chart-4',
];

function faixaDaInfestacao(nivel: number) {
  if (nivel >= 4) return FAIXA('alta', 'Alta · nível 4–5', CRITICO);
  if (nivel >= 2) return FAIXA('media', 'Média · nível 2–3', ATENCAO);
  return FAIXA('baixa', 'Baixa · nível 0–1', OK);
}

function faixaDoDescanso(pasto: PastoDaTelaDePastagem) {
  if (pasto.vedadoHaDias !== null) return FAIXA('vedado', 'Vedado', NEUTRO);
  return FAIXA('ocupado', 'Ocupado', INFO);
}

function faixaDoLote(pasto: PastoDaTelaDePastagem) {
  const indice = CATEGORIAS.findIndex((categoria) => pasto.lote?.startsWith(categoria) === true);
  const categoria = CATEGORIAS[indice];
  if (categoria === undefined) return FAIXA('sem-lote', 'Sem lote', NEUTRO);
  return FAIXA(categoria, categoria, { classes: CLASSES_DAS_CATEGORIAS[indice] ?? NEUTRO.classes, marca: '' });
}

export function faixaDoPasto(indicador: IndicadorDoMapa, pasto: PastoDaTelaDePastagem): FaixaDoMapa {
  switch (indicador) {
    case 'lotacao':
      return FAIXAS_DA_LOTACAO[situacaoDoPasto(pasto)] ?? FAIXA('sem-lote', 'Sem lote', NEUTRO);
    case 'condicao':
      return FAIXAS_DA_CONDICAO[pasto.condicao];
    case 'invasoras':
      return faixaDaInfestacao(pasto.nivelDeInfestacao);
    case 'descanso':
      return faixaDoDescanso(pasto);
    case 'lote':
      return faixaDoLote(pasto);
  }
}

export function valorDoPasto(indicador: IndicadorDoMapa, pasto: PastoDaTelaDePastagem) {
  const faixa = faixaDoPasto(indicador, pasto);
  if (indicador !== 'lotacao') return `${faixa.marca}${faixa.rotulo}`;
  if (pasto.vedadoHaDias !== null) return `vedado · ${String(pasto.vedadoHaDias)} d`;
  if (pasto.lotacaoUaHa === null || percentualDoSuporte(pasto) === null) return 'sem lote';
  return `${faixa.marca}${formatarUaHa(pasto.lotacaoUaHa)} UA/ha`;
}

export function legendaDoMapa(indicador: IndicadorDoMapa, pastos: readonly PastoDaTelaDePastagem[]) {
  const contagem = new Map<string, { faixa: FaixaDoMapa; quantidade: number }>();
  for (const pasto of pastos) {
    const faixa = faixaDoPasto(indicador, pasto);
    const atual = contagem.get(faixa.chave);
    contagem.set(faixa.chave, { faixa, quantidade: (atual?.quantidade ?? 0) + 1 });
  }
  return [...contagem.values()];
}
