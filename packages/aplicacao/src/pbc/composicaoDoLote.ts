import {
  criarCabecas,
  criarPesoMedio,
  falha,
  sucesso,
  type CategoriaDoLote,
  type LinhaDaComposicao,
  type Resultado,
} from '@central/dominio';

export type LinhaDaComposicaoDoLote = {
  readonly cabecas: number;
  readonly peso_medio_kg: number | null;
  readonly peso_estimado: boolean;
  readonly categoria_animal: { readonly codigo: string } | null;
};

export type LinhaDoLoteAtivo = {
  readonly id: string;
  readonly nome: string;
  readonly local_tipo: string;
  readonly local_id: string;
  readonly lote_composicao: ReadonlyArray<LinhaDaComposicaoDoLote>;
};

export type LinhaDoLoteInvalida = { readonly codigo: 'linha_invalida' };

const LINHA_DO_LOTE_INVALIDA: LinhaDoLoteInvalida = { codigo: 'linha_invalida' };

const CATEGORIAS_DO_LOTE: Readonly<Record<CategoriaDoLote, true>> = {
  bezerro_mamando: true,
  bezerra_mamando: true,
  bezerro_desmamado: true,
  bezerra_desmamada: true,
  garrote: true,
  tourinho: true,
  novilha: true,
  boi_magro: true,
  novilha_erada: true,
  boi_terminacao: true,
  vaca_solteira: true,
  vaca_prenhe: true,
  vaca_com_cria: true,
  primipara: true,
  vaca_descarte: true,
  touro: true,
  touro_descarte: true,
  rufiao: true,
  a_revisar: true,
};

function ehCategoriaDoLote(codigo: string): codigo is CategoriaDoLote {
  return Object.hasOwn(CATEGORIAS_DO_LOTE, codigo);
}

export function linhaDaComposicaoDaLinha(
  linha: LinhaDaComposicaoDoLote,
): Resultado<LinhaDaComposicao, LinhaDoLoteInvalida> {
  const codigo = linha.categoria_animal?.codigo ?? '';
  const cabecas = criarCabecas(linha.cabecas);
  if (!ehCategoriaDoLote(codigo) || !cabecas.ok) return falha(LINHA_DO_LOTE_INVALIDA);
  if (linha.peso_medio_kg === null) return sucesso({ categoria: codigo, cabecas: cabecas.valor });
  const pesoMedio = criarPesoMedio(linha.peso_medio_kg, linha.peso_estimado ? 'estimado' : 'pesagem');
  return pesoMedio.ok
    ? sucesso({ categoria: codigo, cabecas: cabecas.valor, pesoMedio: pesoMedio.valor })
    : falha(LINHA_DO_LOTE_INVALIDA);
}
