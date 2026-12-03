import type {
  CategoriaNoPan,
  CelulaNaEntrega,
  MesDaCategoria,
  PanNaEntrega,
  SuplementoNoPan,
} from '@central/aplicacao';
import { escreverParagrafo, escreverSobretitulo, escreverTituloDaPagina, pular } from './blocosDoPdf.ts';
import { corDoToken } from './coresDaEntrega.ts';
import { formatarNumero, formatarReais, SEM_VALOR } from './formatos.ts';
import { estilo, LARGURA_UTIL, type Folha } from './folhaDoPdf.ts';
import { desenharTabela, type Coluna, type LinhaDaTabela } from './tabelaDoPdf.ts';

export const SEM_PRECO = 'sem preço';
export const SEM_PESO_DO_SACO = 'sem peso do saco';

const RESPIRO = 18;
const TAMANHO_DA_NOTA = 9;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function colunas(titulos: ReadonlyArray<string>, proporcoes: ReadonlyArray<number>, direita: ReadonlyArray<number>) {
  return titulos.map<Coluna>((titulo, indice) => ({
    titulo,
    largura: (proporcoes[indice] ?? 0) * LARGURA_UTIL,
    alinhamento: direita.includes(indice) ? 'direita' : 'esquerda',
  }));
}

const COLUNAS_DAS_CATEGORIAS = colunas(
  ['Categoria', 'Cab', 'Suplementação no ano (g por cabeça por dia)'],
  [0.22, 0.1, 0.68],
  [1],
);
const COLUNAS_DOS_SUPLEMENTOS = colunas(
  ['Suplemento', 'kg', 'Sacos', 'R$/kg', 'Custo'],
  [0.34, 0.16, 0.14, 0.14, 0.22],
  [1, 2, 3, 4],
);

function textoDaCelula(celula: CelulaNaEntrega): string {
  switch (celula.tipo) {
    case 'suplemento':
      return `${celula.suplemento} · ${formatarNumero(celula.gramasPorCabecaDia)} g`;
    case 'sem_suplementacao':
      return 'sem suplementação';
    case 'vazia':
      return 'sem plano';
  }
}

function nomeDoMes(mes: number): string {
  return MESES[mes - 1] ?? String(mes);
}

type Trecho = { inicio: number; fim: number; texto: string };

export function trechosDaCategoria(meses: ReadonlyArray<MesDaCategoria>): string {
  const ordenados = [...meses].sort((a, b) => a.mes - b.mes);
  const trechos = ordenados.reduce<Trecho[]>((juntos, { mes, celula }) => {
    const texto = textoDaCelula(celula);
    const ultimo = juntos.at(-1);
    if (ultimo !== undefined && ultimo.texto === texto && ultimo.fim === mes - 1) {
      return [...juntos.slice(0, -1), { ...ultimo, fim: mes }];
    }
    return [...juntos, { inicio: mes, fim: mes, texto }];
  }, []);
  return trechos
    .map(
      ({ inicio, fim, texto }) =>
        `${inicio === fim ? nomeDoMes(inicio) : `${nomeDoMes(inicio)} a ${nomeDoMes(fim)}`} · ${texto}`,
    )
    .join('; ');
}

function cabecasDaCategoria(meses: ReadonlyArray<MesDaCategoria>): string {
  const cabecas = meses.map((mes) => mes.cabecas);
  if (cabecas.length === 0) return SEM_VALOR;
  const [menor, maior] = [Math.min(...cabecas), Math.max(...cabecas)];
  return menor === maior ? formatarNumero(menor) : `${formatarNumero(menor)} a ${formatarNumero(maior)}`;
}

export function linhaDaCategoria(categoria: CategoriaNoPan): LinhaDaTabela {
  return {
    tipo: 'comum',
    celulas: [
      { texto: categoria.nome, fonte: 'negrito' },
      { texto: cabecasDaCategoria(categoria.meses) },
      { texto: trechosDaCategoria(categoria.meses) },
    ],
  };
}

export function linhaDoSuplemento(suplemento: SuplementoNoPan): LinhaDaTabela {
  const muted = corDoToken('--muted-foreground');
  const saco =
    suplemento.pesoDoSacoKg === null ? SEM_PESO_DO_SACO : `saco ${formatarNumero(suplemento.pesoDoSacoKg)} kg`;
  return {
    tipo: 'comum',
    celulas: [
      { texto: `${suplemento.nome} · ${saco}` },
      { texto: formatarNumero(suplemento.quilos, 1) },
      suplemento.sacos === null ? { texto: SEM_PESO_DO_SACO, cor: muted } : { texto: formatarNumero(suplemento.sacos) },
      suplemento.custoPorKg === null
        ? { texto: SEM_PRECO, cor: muted }
        : { texto: formatarNumero(suplemento.custoPorKg, 2) },
      suplemento.custo === null ? { texto: SEM_PRECO, cor: muted } : { texto: formatarReais(suplemento.custo) },
    ],
  };
}

function somaOuNada(valores: ReadonlyArray<number | null>): number | null {
  return valores.some((valor) => valor === null)
    ? null
    : valores.reduce<number>((soma, valor) => soma + (valor ?? 0), 0);
}

export function linhaDoTotal(pan: PanNaEntrega): LinhaDaTabela {
  const sacos = somaOuNada(pan.suplementos.map((suplemento) => suplemento.sacos));
  const quilos = pan.suplementos.reduce((soma, suplemento) => soma + suplemento.quilos, 0);
  return {
    tipo: 'total',
    celulas: [
      { texto: 'Total do ano' },
      { texto: formatarNumero(quilos, 1) },
      { texto: sacos === null ? SEM_VALOR : formatarNumero(sacos) },
      { texto: '' },
      { texto: pan.custoDoAno === null ? SEM_PRECO : formatarReais(pan.custoDoAno) },
    ],
  };
}

export function textoDoCustoPorCabeca(pan: PanNaEntrega): string {
  const valor = pan.custoPorCabecaNoAno === null ? SEM_PRECO : formatarReais(pan.custoPorCabecaNoAno);
  return `Custo por cabeça no ano: ${valor}`;
}

export function desenharPan(folha: Folha, pan: PanNaEntrega): void {
  escreverTituloDaPagina(folha, `PAN ${String(pan.ano)} · suplementação`);
  escreverParagrafo(
    folha,
    'O que cada categoria recebe no cocho, em g por cabeça por dia. Meses iguais aparecem juntos.',
  );
  pular(folha, RESPIRO / 2);
  desenharTabela(folha, COLUNAS_DAS_CATEGORIAS, pan.categorias.map(linhaDaCategoria));
  pular(folha, RESPIRO);
  escreverSobretitulo(folha, 'No ano');
  desenharTabela(folha, COLUNAS_DOS_SUPLEMENTOS, [...pan.suplementos.map(linhaDoSuplemento), linhaDoTotal(pan)]);
  escreverParagrafo(folha, textoDoCustoPorCabeca(pan), estilo('negrito', TAMANHO_DA_NOTA + 1));
  escreverParagrafo(
    folha,
    'Sacos arredondados para cima em cada mês. O preço por kg e o peso do saco são os guardados nesta versão.',
    estilo('regular', TAMANHO_DA_NOTA, corDoToken('--muted-foreground')),
  );
}
