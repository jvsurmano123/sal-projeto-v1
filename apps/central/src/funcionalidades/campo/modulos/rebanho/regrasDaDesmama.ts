import type { CategoriaDoCampo, FatoDoCampo, LinhaDoLote, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { lerInteiro } from './apoioDoRebanho.ts';

export type ModoDaMudanca = 'desmama' | 'mudanca_categoria';

export type ValoresDaDesmama = {
  readonly modo: ModoDaMudanca;
  readonly loteId: string;
  readonly linhaId: string;
  readonly quantidade: string;
  readonly paraId: string;
  readonly destinoId: string;
};

export const DESMAMA_INICIAL: ValoresDaDesmama = {
  modo: 'mudanca_categoria',
  loteId: '',
  linhaId: '',
  quantidade: '',
  paraId: '',
  destinoId: '',
};

export type SituacaoDaDesmama = {
  readonly lote: LoteDoCampo | undefined;
  readonly linha: LinhaDoLote | undefined;
  readonly cabecas: number | null;
  readonly acima: boolean;
  readonly erroDaQuantidade: string | undefined;
  readonly categorias: ReadonlyArray<CategoriaDoCampo>;
  readonly oQueFalta: string | undefined;
};

export function modoDoValor(valor: string): ModoDaMudanca {
  return valor === 'desmama' ? 'desmama' : 'mudanca_categoria';
}

function oQueFalta(situacao: Omit<SituacaoDaDesmama, 'oQueFalta'>, paraId: string): string | undefined {
  const { lote, linha, cabecas, acima } = situacao;
  if (lote === undefined) return 'Escolha o lote';
  if (linha === undefined) return 'Escolha a linha do lote';
  if (cabecas === null || cabecas <= 0) return 'Informe a quantidade';
  if (acima) return 'Quantidade acima da linha';
  return paraId === '' ? 'Escolha a categoria nova' : undefined;
}

export function situacaoDaDesmama(
  foto: PacoteDoCampo,
  lotes: ReadonlyArray<LoteDoCampo>,
  valores: ValoresDaDesmama,
): SituacaoDaDesmama {
  const lote = lotes.find(({ id }) => id === valores.loteId);
  const linha = lote?.composicao.find(({ id }) => id === valores.linhaId);
  const cabecas = lerInteiro(valores.quantidade);
  const acima = linha !== undefined && cabecas !== null && cabecas > linha.cabecas;
  const base = {
    lote,
    linha,
    cabecas,
    acima,
    erroDaQuantidade: acima ? `Passa da linha: só há ${numero(linha.cabecas)} cabeças.` : undefined,
    categorias: foto.categorias.filter(
      ({ sexo, id }) => linha !== undefined && id !== linha.categoriaId && (sexo === null || sexo === linha.sexo),
    ),
  };
  return { ...base, oQueFalta: oQueFalta(base, valores.paraId) };
}

export function fatoDaDesmama(situacao: SituacaoDaDesmama, valores: ValoresDaDesmama): FatoDoCampo | null {
  const { lote, linha, cabecas } = situacao;
  if (lote === undefined || linha === undefined || cabecas === null) return null;
  const linhas = [{ composicaoId: linha.id, cabecas, categoriaParaId: valores.paraId }];
  if (valores.modo === 'mudanca_categoria') return { tipo: 'mudanca_categoria', payload: { loteId: lote.id, linhas } };
  const loteDestinoId = valores.destinoId === '' ? null : valores.destinoId;
  return { tipo: 'desmama', payload: { loteId: lote.id, loteDestinoId, linhas } };
}
