import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import type { Visita } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { frequenciaDoMes } from './leituras.ts';

function visita(id: string, fazendaId: string, situacao: Visita['situacao']): Visita {
  return {
    id,
    fazendaId,
    versao: 1,
    consultorId: 'consultor',
    dia: '2026-12-02',
    hora: '07:30:00',
    objetivo: 'Visita mensal',
    situacao,
    roteiro: [],
    kmInicial: null,
    kmFinal: null,
    checkinEm: null,
    checkoutEm: null,
    relatorio: '',
    motivo: null,
  };
}

const FAZENDAS: ReadonlyArray<FazendaDaCarteira> = [
  {
    fazendaId: 'f1',
    nome: 'Fazenda 1',
    clienteId: 'c1',
    clienteNome: 'Cliente 1',
    municipio: undefined,
    uf: undefined,
  },
  {
    fazendaId: 'f2',
    nome: 'Fazenda 2',
    clienteId: 'c1',
    clienteNome: 'Cliente 1',
    municipio: undefined,
    uf: undefined,
  },
  {
    fazendaId: 'f3',
    nome: 'Fazenda 3',
    clienteId: 'c2',
    clienteNome: 'Cliente 2',
    municipio: undefined,
    uf: undefined,
  },
];

const CONTRATO: ContratoLido = {
  id: 'k1',
  clienteId: 'c1',
  versao: 1,
  inicio: '2026-01-01',
  fim: '2027-01-01',
  renovacao: 'manual',
  fazendas: [
    { fazendaId: 'f1', frequencia: 'quinzenal' },
    { fazendaId: 'f2', frequencia: 'mensal' },
  ],
  mensalidade: null,
  situacao: 'vigente',
};

describe('D-180 · D-181 · contratado × realizado no mês', () => {
  it('soma a frequência das fazendas do contrato e conta só as visitas concluídas delas', () => {
    const visitas = [
      visita('v1', 'f1', 'concluida'),
      visita('v2', 'f2', 'concluida'),
      visita('v3', 'f1', 'agendada'),
      visita('v4', 'f1', 'cancelada'),
      visita('v5', 'f3', 'concluida'),
    ];
    expect(frequenciaDoMes(visitas, [CONTRATO], FAZENDAS)).toEqual([
      { clienteId: 'c1', clienteNome: 'Cliente 1', contratado: 3, realizado: 2, situacao: 'abaixo' },
      { clienteId: 'c2', clienteNome: 'Cliente 2', contratado: null, realizado: 0, situacao: null },
    ]);
  });

  it('D-973 · contrato que não está vigente não cobra frequência', () => {
    const encerrado: ContratoLido = { ...CONTRATO, situacao: 'encerrado' };
    expect(frequenciaDoMes([], [encerrado], FAZENDAS)[0]).toMatchObject({ contratado: null, situacao: null });
  });
});
