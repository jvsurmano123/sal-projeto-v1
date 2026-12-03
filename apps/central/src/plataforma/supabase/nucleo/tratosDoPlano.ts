import type {
  DadosDosTratosDaTelaDePastagem,
  ExecucaoDeTratoDaTelaDePastagem,
  OperacaoDeTratoDaTelaDePastagem,
} from '@central/aplicacao';

const MESES_ABREVIADOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES_DE_INICIO_DA_SAFRA = 10;
const MESES_NA_SAFRA = 12;

export type OperacaoLida = {
  readonly id: string;
  readonly nome: string;
  readonly insumoId: string;
  readonly doseKgHa: number;
  readonly mes: number;
  readonly pastos: readonly { readonly pastoId: string; readonly areaHa: number }[];
};

export type EventoDeTrato = {
  readonly operacaoId: string;
  readonly pastoId: string;
  readonly diaFato: string;
  readonly autorId: string;
  readonly areaFeitaHa: number;
  readonly quantidadeKg: number;
};

export type LidoDosTratos = {
  readonly ano: number;
  readonly mesAtual: number;
  readonly revisao: number | null;
  readonly versaoPublicada: number;
  readonly vigenteDesde: string | null;
  readonly emRascunho: 'sim' | 'nao';
  readonly operacoes: readonly OperacaoLida[];
  readonly insumos: readonly { readonly id: string; readonly nome: string; readonly unidade: string }[];
  readonly pastos: readonly { readonly id: string; readonly nome: string; readonly areaHa: number }[];
  readonly autores: ReadonlyMap<string, string>;
  readonly eventos: readonly EventoDeTrato[];
};

function posicaoNaSafra(mes: number) {
  return ((mes - MES_DE_INICIO_DA_SAFRA + MESES_NA_SAFRA) % MESES_NA_SAFRA) + 1;
}

function dataBrasileira(iso: string) {
  const partes = iso.slice(0, 10).split('-');
  return `${partes[2] ?? ''}/${partes[1] ?? ''}`;
}

function areaDaOperacao(operacao: OperacaoLida) {
  return operacao.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
}

function areaFeita(operacao: OperacaoLida, eventos: readonly EventoDeTrato[]) {
  const pastosDoPlano = new Set(operacao.pastos.map((pasto) => pasto.pastoId));
  return eventos
    .filter((evento) => evento.operacaoId === operacao.id && pastosDoPlano.has(evento.pastoId))
    .reduce((soma, evento) => soma + evento.areaFeitaHa, 0);
}

function estaAtrasada(operacao: OperacaoLida, lido: LidoDosTratos) {
  const feita = areaFeita(operacao, lido.eventos);
  const passouDoMes = posicaoNaSafra(operacao.mes) < posicaoNaSafra(lido.mesAtual);
  return passouDoMes && feita < areaDaOperacao(operacao) ? 'sim' : 'nao';
}

function execucoesDaOperacao(operacao: OperacaoLida, lido: LidoDosTratos): ExecucaoDeTratoDaTelaDePastagem[] {
  const eventos = lido.eventos.filter((evento) => evento.operacaoId === operacao.id);
  return operacao.pastos.map((pasto) => {
    const nome = lido.pastos.find((conhecido) => conhecido.id === pasto.pastoId)?.nome ?? 'Pasto';
    const doPasto = eventos
      .filter((evento) => evento.pastoId === pasto.pastoId)
      .sort((a, b) => a.diaFato.localeCompare(b.diaFato));
    const ultimo = doPasto.at(-1);
    if (ultimo === undefined) {
      return {
        pasto: nome,
        data: null,
        areaFeitaHa: 0,
        areaDoPastoHa: pasto.areaHa,
        quantidade: null,
        lancadoPor: null,
      };
    }
    return {
      pasto: nome,
      data: dataBrasileira(ultimo.diaFato),
      areaFeitaHa: doPasto.reduce((soma, evento) => soma + evento.areaFeitaHa, 0),
      areaDoPastoHa: pasto.areaHa,
      quantidade: doPasto.reduce((soma, evento) => soma + evento.quantidadeKg, 0),
      lancadoPor: lido.autores.get(ultimo.autorId) ?? null,
    };
  });
}

export function operacaoDaTela(operacao: OperacaoLida, lido: LidoDosTratos): OperacaoDeTratoDaTelaDePastagem {
  const insumo = lido.insumos.find((conhecido) => conhecido.id === operacao.insumoId);
  const pastosDoPlano = operacao.pastos.map((pasto) => ({
    pastoId: pasto.pastoId,
    nome: lido.pastos.find((conhecido) => conhecido.id === pasto.pastoId)?.nome ?? 'Pasto',
    areaHa: pasto.areaHa,
  }));
  const area = areaDaOperacao(operacao);
  return {
    id: operacao.id,
    nome: operacao.nome,
    produto: `${insumo?.nome ?? 'Insumo'} · ${String(operacao.doseKgHa).replace('.', ',')} kg/ha`,
    mes: MESES_ABREVIADOS[operacao.mes - 1] ?? '',
    mesNumero: operacao.mes,
    insumoId: operacao.insumoId,
    doseKgHa: operacao.doseKgHa,
    pastos: pastosDoPlano.length,
    areaPlanejadaHa: area,
    quantidadePlanejada: Math.round(area * operacao.doseKgHa),
    unidade: 'kg',
    atrasada: estaAtrasada(operacao, lido),
    pastosDoPlano,
    execucoes: execucoesDaOperacao(operacao, lido),
  };
}

export function planoDeTratosDoLido(lido: LidoDosTratos): DadosDosTratosDaTelaDePastagem {
  return {
    safra: `Safra ${String(lido.ano - 1)}/${String(lido.ano).slice(2)}`,
    ano: lido.ano,
    mesAtual: lido.mesAtual,
    revisao: lido.revisao,
    emRascunho: lido.emRascunho,
    plano: {
      titulo: `Plano de tratos ${String(lido.ano - 1)}/${String(lido.ano).slice(2)}`,
      versao: lido.versaoPublicada,
      vigencia:
        lido.vigenteDesde === null
          ? 'ainda sem versão publicada'
          : `vigente desde ${dataBrasileira(lido.vigenteDesde)}`,
    },
    insumos: lido.insumos,
    pastos: lido.pastos.map((pasto) => ({ pastoId: pasto.id, nome: pasto.nome, areaHa: pasto.areaHa })),
    operacoes: lido.operacoes.map((operacao) => operacaoDaTela(operacao, lido)),
  };
}
