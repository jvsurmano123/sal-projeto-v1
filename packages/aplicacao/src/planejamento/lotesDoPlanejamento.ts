import {
  curvaDaPremissa,
  MES_INICIAL_DO_BALANCO,
  projetarPeso,
  type CurvaDeGanho,
  type CurvaDeGanhoDoGrupo,
  type MesDoAno,
  type PesoMedio,
  type PremissaDoLote,
} from '@central/dominio';
import type { GadoDoLoteAtivo } from '../pastagem/pastosDaLotacao.ts';

const MESES_NO_ANO = 12;

export type SaidaDoLote =
  | { readonly situacao: 'sai'; readonly mes: MesDoAno; readonly ano: number; readonly quilos: number }
  | { readonly situacao: 'fica_o_ano' }
  | { readonly situacao: 'sem_curva' }
  | { readonly situacao: 'sem_peso' };

export type LoteDoPlanejamento = {
  readonly loteId: string;
  readonly nome: string;
  readonly cabecas: number;
  readonly pesoHoje: PesoMedio | null;
  readonly saida: SaidaDoLote;
};

export type CurvaDisponivel = {
  readonly grupo: string;
  readonly ganhoAnualEmArrobas: number;
  readonly pesoDeSaidaEmQuilos: number;
};

export type InicioDoAno = { readonly ano: number; readonly primeiroMes: MesDoAno };

export function curvasDisponiveis(curvas: ReadonlyArray<CurvaDeGanhoDoGrupo>): ReadonlyArray<CurvaDisponivel> {
  return curvas.map(({ grupo, curva }) => ({
    grupo,
    ganhoAnualEmArrobas: curva.ganhoAnualPorCabeca,
    pesoDeSaidaEmQuilos: curva.pesoDeSaidaEmQuilos,
  }));
}

export type EntradaDosLotesDoPlanejamento = {
  readonly gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>;
  readonly premissas: ReadonlyArray<PremissaDoLote>;
  readonly curvas: ReadonlyArray<CurvaDeGanhoDoGrupo>;
  readonly inicio: InicioDoAno;
};

export function lotesDoPlanejamento({
  gadoDosLotes,
  premissas,
  curvas,
  inicio,
}: EntradaDosLotesDoPlanejamento): ReadonlyArray<LoteDoPlanejamento> {
  return gadoDosLotes.map(({ lote, gado }) => {
    const pesoHoje = gado.situacao === 'com_peso' ? gado.gado.pesoMedio : null;
    const premissa = premissas.find(({ loteId }) => loteId === lote.loteId);
    const curva = premissa === undefined ? null : curvaDaPremissa(premissa, curvas);
    return {
      loteId: lote.loteId,
      nome: lote.nome,
      cabecas: lote.composicao.reduce((soma, { cabecas }) => soma + cabecas, 0),
      pesoHoje,
      saida: saidaDoLote(pesoHoje, curva?.ok === true ? curva.valor : null, inicio),
    };
  });
}

function saidaDoLote(pesoHoje: PesoMedio | null, curva: CurvaDeGanho | null, inicio: InicioDoAno): SaidaDoLote {
  if (curva === null) return { situacao: 'sem_curva' };
  if (pesoHoje === null) return { situacao: 'sem_peso' };
  const projecao = projetarPeso({
    pesoInicial: pesoHoje,
    curva,
    mesInicial: MES_INICIAL_DO_BALANCO,
    quantidadeDeMeses: MESES_NO_ANO,
  });
  if (!projecao.ok) return { situacao: 'fica_o_ano' };
  const saida = projecao.valor.meses.find((mes) => mes.situacao === 'saida');
  if (saida?.situacao !== 'saida') return { situacao: 'fica_o_ano' };
  return {
    situacao: 'sai',
    mes: saida.mes,
    ano: saida.mes >= inicio.primeiroMes ? inicio.ano : inicio.ano + 1,
    quilos: saida.peso.quilos,
  };
}
