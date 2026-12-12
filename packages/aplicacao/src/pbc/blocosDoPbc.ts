import type {
  BlocoDaTelaDeVisao,
  NumeroDoBlocoDaTelaDeVisao,
  PastoDaTelaDePastagem,
  TomDaTelaDeVisao,
} from '../pagina-do-cliente/index.ts';
import type { LeituraDoPbc } from './leituraDoPbc.ts';

const META_DE_MORTALIDADE = 1.5;
const LOTACAO_SOBRANDO = 0.9;
const PERCENTUAL = 100;
const FOLGA_DA_MORTALIDADE = 1.3;
const CASAS_DA_LOTACAO = 2;
const CATEGORIAS_NO_GRAFICO = 6;

export function numero(
  base: Pick<NumeroDoBlocoDaTelaDeVisao, 'id' | 'rotulo' | 'valor'> & Partial<NumeroDoBlocoDaTelaDeVisao>,
): NumeroDoBlocoDaTelaDeVisao {
  return {
    unidade: null,
    detalhe: null,
    tom: 'neutro',
    abreDetalhe: 'nao',
    destaque: 'nao',
    emReais: 'nao',
    semReais: null,
    ...base,
  };
}

export function formatar(valor: number, casas: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function areaEfetivaTotal(pastos: ReadonlyArray<PastoDaTelaDePastagem>): number {
  return pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
}

function areaTotal(pastos: ReadonlyArray<PastoDaTelaDePastagem>): number {
  return pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
}

export function uaTotal(pastos: ReadonlyArray<PastoDaTelaDePastagem>): number {
  return pastos.reduce((soma, pasto) => soma + (pasto.lotacaoUaHa ?? 0) * pasto.areaEfetivaHa, 0);
}

function segmentosDaLotacao(pastos: ReadonlyArray<PastoDaTelaDePastagem>) {
  let naMeta = 0;
  let sobrando = 0;
  let lotados = 0;
  let vedados = 0;
  for (const pasto of pastos) {
    if ((pasto.vedadoHaDias ?? 0) > 0) {
      vedados += 1;
      continue;
    }
    if (pasto.lotacaoUaHa === null || pasto.suporteUaHa === 0) continue;
    const relacao = pasto.lotacaoUaHa / pasto.suporteUaHa;
    if (relacao < LOTACAO_SOBRANDO) sobrando += 1;
    else if (relacao <= 1) naMeta += 1;
    else lotados += 1;
  }
  return [
    { rotulo: 'na meta', quantidade: naMeta, marca: '✓', tom: 'ok' as const },
    { rotulo: 'sobrando pasto', quantidade: sobrando, marca: '■', tom: 'informativo' as const },
    { rotulo: 'lotados demais', quantidade: lotados, marca: '✕', tom: 'danger' as const },
    { rotulo: 'vedado', quantidade: vedados, marca: '', tom: 'vedado' as const },
  ];
}

function capimPredominante(pastos: ReadonlyArray<PastoDaTelaDePastagem>): string {
  const contagem = new Map<string, number>();
  for (const pasto of pastos) contagem.set(pasto.capim, (contagem.get(pasto.capim) ?? 0) + 1);
  const ordenado = [...contagem].sort((a, b) => b[1] - a[1]);
  const topo = ordenado[0];
  if (topo === undefined) return 'sem base';
  const total = pastos.length === 0 ? 1 : pastos.length;
  return `${topo[0]} ${String(Math.round((topo[1] / total) * PERCENTUAL))}%`;
}

function infestacaoMedia(pastos: ReadonlyArray<PastoDaTelaDePastagem>): number {
  const avaliados = pastos.filter((pasto) => pasto.nivelDeInfestacao > 0);
  if (avaliados.length === 0) return 0;
  return avaliados.reduce((soma, pasto) => soma + pasto.nivelDeInfestacao, 0) / avaliados.length;
}

function tomDaMortalidade(valor: number): TomDaTelaDeVisao {
  if (valor <= META_DE_MORTALIDADE) return 'ok';
  if (valor <= META_DE_MORTALIDADE * FOLGA_DA_MORTALIDADE) return 'warning';
  return 'danger';
}

function numeroDaLotacao(
  pastos: ReadonlyArray<PastoDaTelaDePastagem>,
  ua: number,
  area: number,
): NumeroDoBlocoDaTelaDeVisao {
  const semPesagem = pastos.filter((pasto) => pasto.semPesagem === 'sim').length;
  return numero({
    id: 'lotacao',
    rotulo: 'Lotação',
    valor: area === 0 ? 'sem base' : formatar(ua / area, CASAS_DA_LOTACAO),
    unidade: area === 0 ? null : 'UA/ha',
    detalhe:
      semPesagem === 0
        ? `${String(pastos.length)} pastos com peso`
        : `Estimado · ${String(semPesagem)} de ${String(pastos.length)} pastos sem pesagem`,
    tom: area === 0 || semPesagem > 0 ? 'estimado' : 'ok',
    abreDetalhe: 'sim',
  });
}

function numeroDaEficiencia(area: number, total: number): NumeroDoBlocoDaTelaDeVisao {
  return numero({
    id: 'eficiencia',
    rotulo: 'Eficiência de área',
    valor: total === 0 ? 'sem base' : String(Math.round((area / total) * PERCENTUAL)),
    unidade: total === 0 ? null : '% efetiva',
    detalhe: total === 0 ? null : `${formatar(area, 0)} de ${formatar(total, 0)} ha`,
    tom: 'neutro',
  });
}

function numeroDaChuva(chuva: LeituraDoPbc['chuva']): NumeroDoBlocoDaTelaDeVisao {
  if (chuva === null) {
    return numero({
      id: 'chuva',
      rotulo: 'Chuva no período',
      valor: 'sem base',
      detalhe: 'Nenhuma leitura de pluviômetro no período',
      tom: 'estimado',
    });
  }
  return numero({
    id: 'chuva',
    rotulo: 'Chuva no período',
    valor: formatar(chuva.mm, 0),
    unidade: 'mm',
    detalhe: chuva.media === null ? 'Média histórica sem base' : `média histórica ${formatar(chuva.media, 0)} mm`,
    tom: 'neutro',
  });
}

export function blocoDaArea(leitura: LeituraDoPbc): BlocoDaTelaDeVisao {
  const pastos = leitura.pastos;
  const area = areaEfetivaTotal(pastos);
  const ua = uaTotal(pastos);
  return {
    id: 'area-e-pastagem',
    titulo: '1 · Área e pastagem',
    abrirRotulo: 'Abrir Pastagem →',
    abrirDestino: 'mapa',
    numeros: [
      numeroDaLotacao(pastos, ua, area),
      numeroDaEficiencia(area, areaTotal(pastos)),
      numeroDaChuva(leitura.chuva),
    ],
    grafico: {
      tipo: 'faixa',
      titulo: `Lotação × suporte por pasto · ${String(pastos.length)} pastos`,
      segmentos: segmentosDaLotacao(pastos),
      rodape: `Capim predominante: ${capimPredominante(pastos)} · invasoras nível médio ${formatar(infestacaoMedia(pastos), 1)} de 5`,
    },
    lista: null,
  };
}

function numeroDoGmd(gmd: LeituraDoPbc['gmd']): NumeroDoBlocoDaTelaDeVisao {
  return numero({
    id: 'gmd',
    rotulo: 'GMD de período',
    valor: gmd === null ? 'sem pesagem' : formatar(gmd, CASAS_DA_LOTACAO),
    unidade: gmd === null ? null : 'kg/dia',
    detalhe: gmd === null ? 'Nenhuma pesagem com histórico no período' : 'Pesagens do período',
    tom: gmd === null ? 'estimado' : 'ok',
    destaque: 'sim',
  });
}

function numeroDaMortalidade(mortalidade: LeituraDoPbc['mortalidade']): NumeroDoBlocoDaTelaDeVisao {
  return numero({
    id: 'mortalidade',
    rotulo: 'Mortalidade 12 m',
    valor: mortalidade === null ? 'sem base' : formatar(mortalidade.valor, 1),
    unidade: mortalidade === null ? null : '%',
    detalhe:
      mortalidade === null ? 'Nenhum evento do rebanho em 12 meses' : `meta ≤ ${formatar(META_DE_MORTALIDADE, 1)}%`,
    tom: mortalidade === null ? 'estimado' : tomDaMortalidade(mortalidade.valor),
    destaque: 'sim',
  });
}

export function blocoDoRebanho(leitura: LeituraDoPbc): BlocoDaTelaDeVisao {
  const { rebanho, gmd, mortalidade } = leitura;
  return {
    id: 'rebanho-e-zootecnia',
    titulo: '2 · Rebanho e zootecnia',
    abrirRotulo: 'Abrir Rebanho →',
    abrirDestino: 'lotes',
    numeros: [
      numero({
        id: 'rebanho',
        rotulo: 'Rebanho',
        valor: formatar(rebanho.cabecas, 0),
        unidade: 'cab',
        detalhe: `≈ ${formatar(rebanho.ua, 0)} UA · ${String(rebanho.lotes)} lotes`,
      }),
      numeroDoGmd(gmd),
      numeroDaMortalidade(mortalidade),
    ],
    grafico: {
      tipo: 'barras',
      titulo: 'Cabeças por categoria',
      barras: rebanho.categorias.slice(0, CATEGORIAS_NO_GRAFICO).map((categoria) => ({
        rotulo: categoria.nome,
        valor: categoria.cabecas,
      })),
    },
    lista: null,
  };
}
