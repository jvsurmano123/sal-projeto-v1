import type { CategoriaDoCampo, FatoDoCampo, LinhaDoLote, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { numero } from '../../componentes/formatos.ts';
import { lerInteiro } from './apoioDoRebanho.ts';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

export type ModoDaMudanca = 'desmama' | 'apartacao' | 'mudanca_categoria';

export type ValoresDaDesmama = {
  readonly modo: ModoDaMudanca;
  readonly loteId: string;
  readonly linhaId: string;
  readonly quantidade: string;
  readonly paraId: string;
  readonly destinoId: string;
  readonly novoNome: string;
};

export const LOTE_NOVO = '__novo__';

export const DESMAMA_INICIAL: ValoresDaDesmama = {
  modo: 'mudanca_categoria',
  loteId: '',
  linhaId: '',
  quantidade: '',
  paraId: '',
  destinoId: '',
  novoNome: '',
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
  if (valor === 'desmama' || valor === 'apartacao') return valor;
  return 'mudanca_categoria';
}

function faltaNoNome({ modo, novoNome }: ValoresDaDesmama): string | undefined {
  if (novoNome.trim() === '') return 'Informe o nome do lote novo';
  return modo === 'mudanca_categoria' ? undefined : faltaEncurtar(novoNome);
}

function oQueFalta(situacao: Omit<SituacaoDaDesmama, 'oQueFalta'>, valores: ValoresDaDesmama): string | undefined {
  const { lote, linha, cabecas, acima } = situacao;
  if (lote === undefined) return 'Escolha o lote';
  if (linha === undefined) return 'Escolha a linha do lote';
  if (cabecas === null || cabecas <= 0) return 'Informe a quantidade';
  if (acima) return 'Quantidade acima da linha';
  if (valores.paraId === '') return 'Escolha a categoria nova';
  return valores.destinoId === LOTE_NOVO ? faltaNoNome(valores) : undefined;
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
  return { ...base, oQueFalta: oQueFalta(base, valores) };
}

export function fatoDaDesmama(situacao: SituacaoDaDesmama, valores: ValoresDaDesmama): FatoDoCampo | null {
  const { lote, linha, cabecas } = situacao;
  if (lote === undefined || linha === undefined || cabecas === null) return null;
  const linhas = [{ composicaoId: linha.id, cabecas, categoriaParaId: valores.paraId }];
  if (valores.modo === 'mudanca_categoria') return { tipo: 'mudanca_categoria', payload: { loteId: lote.id, linhas } };
  const loteNovo = valores.destinoId === LOTE_NOVO;
  const loteDestinoId = valores.destinoId === '' || loteNovo ? null : valores.destinoId;
  const novoNome = loteNovo ? valores.novoNome.trim() : null;
  return {
    tipo: 'desmama',
    payload: { loteId: lote.id, loteDestinoId, linhas, ...(novoNome === null ? {} : { novoNome }) },
  };
}
