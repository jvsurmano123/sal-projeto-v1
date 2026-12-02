import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { CurvaDeGanhoDoGrupo } from '../padroes/padraoDeManejo.ts';
import type { CategoriaAnimal, CategoriaDoLote } from '../rebanho/categoriaAnimal.ts';
import type { ComposicaoDoLote } from '../rebanho/composicaoDoLote.ts';
import { validarCurvaDeGanho, type CurvaDeGanho } from './curvaDeGanho.ts';

export type CurvaDaPremissa = { readonly grupo: string; readonly pesoDeVendaEmQuilos: number };

export type PremissaDoLote = { readonly loteId: string; readonly curva: CurvaDaPremissa | null };

export type LoteDaPremissa = { readonly loteId: string; readonly composicao: ComposicaoDoLote };

export type ErroDaPremissaDoLote =
  | { readonly codigo: 'grupo_da_curva_desconhecido'; readonly loteId: string; readonly grupo: string }
  | { readonly codigo: 'peso_de_venda_invalido'; readonly loteId: string; readonly informado: number };

const GRUPO_DA_CATEGORIA: Partial<Readonly<Record<CategoriaDoLote, string>>> = {
  boi_magro: 'Boi',
  boi_terminacao: 'Boi',
  garrote: 'Garrote',
  tourinho: 'Garrote',
  bezerro_desmamado: 'Bezerro',
  bezerra_desmamada: 'Bezerro',
} satisfies Partial<Readonly<Record<CategoriaAnimal, string>>>;

export function sugerirPremissaDoLote(
  lote: LoteDaPremissa,
  curvas: ReadonlyArray<CurvaDeGanhoDoGrupo>,
): PremissaDoLote {
  const predominante = [...lote.composicao].sort((primeira, segunda) => segunda.cabecas - primeira.cabecas)[0];
  const grupo = predominante === undefined ? undefined : GRUPO_DA_CATEGORIA[predominante.categoria];
  const doGrupo = curvas.find((curva) => curva.grupo === grupo);
  if (doGrupo === undefined) {
    return { loteId: lote.loteId, curva: null };
  }
  return {
    loteId: lote.loteId,
    curva: { grupo: doGrupo.grupo, pesoDeVendaEmQuilos: doGrupo.curva.pesoDeSaidaEmQuilos },
  };
}

export function curvaDaPremissa(
  { loteId, curva }: PremissaDoLote,
  curvas: ReadonlyArray<CurvaDeGanhoDoGrupo>,
): Resultado<CurvaDeGanho | null, ErroDaPremissaDoLote> {
  if (curva === null) {
    return sucesso(null);
  }
  const doGrupo = curvas.find(({ grupo }) => grupo === curva.grupo);
  if (doGrupo === undefined) {
    return falha({ codigo: 'grupo_da_curva_desconhecido', loteId, grupo: curva.grupo });
  }
  const comPesoDeVenda = validarCurvaDeGanho({
    ganhoAnualPorCabeca: doGrupo.curva.ganhoAnualPorCabeca,
    pesoDeSaidaEmQuilos: curva.pesoDeVendaEmQuilos,
    distribuicaoMensal: doGrupo.curva.distribuicaoMensal,
  });
  if (!comPesoDeVenda.ok) {
    return falha({ codigo: 'peso_de_venda_invalido', loteId, informado: curva.pesoDeVendaEmQuilos });
  }
  return sucesso(comPesoDeVenda.valor);
}
