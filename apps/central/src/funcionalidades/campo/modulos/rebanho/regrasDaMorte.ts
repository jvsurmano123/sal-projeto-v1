import type { CausaDeMorte, FatoDoCampo, LinhaDoLote, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { lerInteiro, textoOuNulo } from './apoioDoRebanho.ts';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

export type ValoresDaMorte = {
  readonly loteId: string;
  readonly linhaId: string;
  readonly quantidade: string;
  readonly causaId: string;
  readonly descricao: string;
  readonly observacao: string;
};

export const MORTE_INICIAL: ValoresDaMorte = {
  loteId: '',
  linhaId: '',
  quantidade: '',
  causaId: '',
  descricao: '',
  observacao: '',
};

export type SituacaoDaMorte = {
  readonly lote: LoteDoCampo | undefined;
  readonly linha: LinhaDoLote | undefined;
  readonly causa: CausaDeMorte | undefined;
  readonly cabecas: number | null;
  readonly acima: boolean;
  readonly erroDaQuantidade: string | undefined;
  readonly oQueFalta: string | undefined;
};

function faltaNosTextos({ exigeDescricao }: CausaDeMorte, { descricao, observacao }: ValoresDaMorte) {
  if (!exigeDescricao) return faltaEncurtar(observacao);
  return descricao.trim() === '' ? 'Descreva a causa' : faltaEncurtar(descricao, observacao);
}

function oQueFalta(situacao: Omit<SituacaoDaMorte, 'oQueFalta'>, valores: ValoresDaMorte): string | undefined {
  const { lote, linha, causa, cabecas, acima } = situacao;
  if (lote === undefined) return 'Escolha o lote';
  if (linha === undefined) return 'Escolha a linha do lote';
  if (cabecas === null || cabecas <= 0) return 'Informe a quantidade';
  if (acima) return 'Quantidade acima do lote';
  if (causa === undefined) return 'Escolha a causa';
  return faltaNosTextos(causa, valores);
}

export function situacaoDaMorte(
  foto: PacoteDoCampo,
  lotes: ReadonlyArray<LoteDoCampo>,
  valores: ValoresDaMorte,
): SituacaoDaMorte {
  const lote = lotes.find(({ id }) => id === valores.loteId);
  const linha = lote?.composicao.find(({ id }) => id === valores.linhaId);
  const causa = foto.causasDeMorte.find(({ id }) => id === valores.causaId);
  const cabecas = lerInteiro(valores.quantidade);
  const acima = linha !== undefined && cabecas !== null && cabecas > linha.cabecas;
  const base = {
    lote,
    linha,
    causa,
    cabecas,
    acima,
    erroDaQuantidade: acima ? `Passa dos ${numero(linha.cabecas)} animais da linha. Confira o número.` : undefined,
  };
  return { ...base, oQueFalta: oQueFalta(base, valores) };
}

export function fatoDaMorte(situacao: SituacaoDaMorte, valores: ValoresDaMorte): FatoDoCampo | null {
  const { lote, linha, causa, cabecas } = situacao;
  if (lote === undefined || linha === undefined || causa === undefined || cabecas === null) return null;
  return {
    tipo: 'morte',
    payload: {
      loteId: lote.id,
      composicaoId: linha.id,
      cabecas,
      causaId: causa.id,
      descricao: causa.exigeDescricao ? valores.descricao.trim() : null,
      observacao: textoOuNulo(valores.observacao),
    },
  };
}
