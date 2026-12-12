import type { PeriodoDaLinhaDeBaseDoPbc } from './linhaDeBaseDoPbc.ts';

export type FazendaParaConsolidarDoCliente = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly cabecas: number;
  readonly ua: number;
  readonly areaEfetivaHa: number;
  readonly entregasRecebidas: number;
  readonly indiceDeExecucao: number | null;
  readonly alertasCriticos: number;
  readonly linhaDeBase: PeriodoDaLinhaDeBaseDoPbc;
};

export type FazendaNoConsolidadoDoCliente = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly indiceDeExecucao: number | null;
  readonly alertasCriticos: number;
  readonly linhaDeBase: PeriodoDaLinhaDeBaseDoPbc;
  readonly naLotacao: boolean;
};

export type ConsolidadoDoCliente = {
  readonly fazendas: number;
  readonly fazendasSemAcessoAoPbc: number;
  readonly cabecas: number;
  readonly ua: number;
  readonly areaEfetivaHa: number;
  readonly lotacao: { readonly uaPorHa: number; readonly fazendasNaConta: number } | null;
  readonly entregasRecebidas: number;
  readonly porFazenda: ReadonlyArray<FazendaNoConsolidadoDoCliente>;
};

function numeroValido(valor: number): number {
  return Number.isFinite(valor) && valor > 0 ? valor : 0;
}

function temArea(fazenda: FazendaParaConsolidarDoCliente): boolean {
  return numeroValido(fazenda.areaEfetivaHa) > 0;
}

function somar(
  fazendas: ReadonlyArray<FazendaParaConsolidarDoCliente>,
  valor: (fazenda: FazendaParaConsolidarDoCliente) => number,
): number {
  return fazendas.reduce((soma, fazenda) => soma + numeroValido(valor(fazenda)), 0);
}

export function consolidarFazendasDoCliente(
  fazendas: ReadonlyArray<FazendaParaConsolidarDoCliente>,
  fazendasSemAcessoAoPbc = 0,
): ConsolidadoDoCliente {
  const comArea = fazendas.filter(temArea);
  const areaEfetivaHa = somar(comArea, (fazenda) => fazenda.areaEfetivaHa);
  const uaComArea = somar(comArea, (fazenda) => fazenda.ua);
  return {
    fazendas: fazendas.length,
    fazendasSemAcessoAoPbc: Number.isInteger(fazendasSemAcessoAoPbc) ? Math.max(0, fazendasSemAcessoAoPbc) : 0,
    cabecas: somar(fazendas, (fazenda) => fazenda.cabecas),
    ua: somar(fazendas, (fazenda) => fazenda.ua),
    areaEfetivaHa,
    lotacao: areaEfetivaHa > 0 ? { uaPorHa: uaComArea / areaEfetivaHa, fazendasNaConta: comArea.length } : null,
    entregasRecebidas: somar(fazendas, (fazenda) => fazenda.entregasRecebidas),
    porFazenda: fazendas.map((fazenda) => ({
      fazendaId: fazenda.fazendaId,
      nome: fazenda.nome,
      indiceDeExecucao: fazenda.indiceDeExecucao,
      alertasCriticos: fazenda.alertasCriticos,
      linhaDeBase: fazenda.linhaDeBase,
      naLotacao: temArea(fazenda),
    })),
  };
}
