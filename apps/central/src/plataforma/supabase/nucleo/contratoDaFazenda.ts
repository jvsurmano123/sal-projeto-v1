import type { DadosDoContratoDaTelaDeCadastro } from '@central/aplicacao';
import { diaCompleto, diasEntre } from '../fazendaDoDono/formatos.ts';

export type ContratoLido = {
  readonly id: string;
  readonly inicio: string;
  readonly fim: string;
  readonly situacao: string;
  readonly fazendas: unknown;
};

export type PessoaDoContrato = { readonly nome: string; readonly papel: string };

export type LidoDoContrato = {
  readonly fazendaId: string;
  readonly hojeIso: string;
  readonly contrato: ContratoLido | null;
  readonly visitasConcluidas: number;
  readonly pessoas: readonly PessoaDoContrato[];
};

const VISITAS_POR_MES: Readonly<Record<string, number>> = {
  semanal: 4,
  quinzenal: 2,
  mensal: 1,
  bimestral: 1,
  trimestral: 1,
};

function objetoDo(valor: unknown, campo: string): unknown {
  if (typeof valor !== 'object' || valor === null || !(campo in valor)) return null;
  return Reflect.get(valor, campo);
}

function daFazenda(fazendas: unknown, fazendaId: string): unknown {
  if (!Array.isArray(fazendas)) return null;
  return fazendas.find((item) => objetoDo(item, 'fazendaId') === fazendaId) ?? null;
}

export function visitasPorMesDoContrato(contrato: ContratoLido, fazendaId: string): number {
  const daFazendaAtual = daFazenda(contrato.fazendas, fazendaId);
  const frequencia = objetoDo(daFazendaAtual, 'frequencia');
  return typeof frequencia === 'string' ? (VISITAS_POR_MES[frequencia] ?? 1) : 1;
}

function visitasPrevistas(contrato: ContratoLido, fazendaId: string): number {
  const meses = Math.max(1, Math.round(diasEntre(contrato.inicio, contrato.fim) / 30));
  return meses * visitasPorMesDoContrato(contrato, fazendaId);
}

function consultores(pessoas: readonly PessoaDoContrato[]): readonly PessoaDoContrato[] {
  return pessoas.filter((pessoa) => pessoa.papel.startsWith('consultor'));
}

export function contratoDaTela(lido: LidoDoContrato): DadosDoContratoDaTelaDeCadastro {
  const { contrato } = lido;
  if (contrato === null) {
    return {
      vigenciaInicio: '—',
      vigenciaFim: '—',
      renovaEmDias: 0,
      plano: 'Sem contrato vigente',
      visitasPorMes: 0,
      visitasFeitas: 0,
      visitasPrevistas: 0,
      escopo: [],
      consultores: consultores(lido.pessoas),
    };
  }
  return {
    vigenciaInicio: diaCompleto(contrato.inicio),
    vigenciaFim: diaCompleto(contrato.fim),
    renovaEmDias: Math.max(0, diasEntre(lido.hojeIso, contrato.fim)),
    plano: 'Contrato vigente',
    visitasPorMes: visitasPorMesDoContrato(contrato, lido.fazendaId),
    visitasFeitas: lido.visitasConcluidas,
    visitasPrevistas: visitasPrevistas(contrato, lido.fazendaId),
    escopo: [],
    consultores: consultores(lido.pessoas),
  };
}
