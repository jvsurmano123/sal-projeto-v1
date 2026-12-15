import {
  clientesDaCarteira,
  type FazendaDaCarteira,
  type ResumoDaCarteira,
  type SaudeDaFazenda,
} from '@central/aplicacao';
import { diaDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { emRisco } from './risco.ts';

const HOJE = diaDeTeste('2026-12-10');

const SEM_AREA = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

function fazenda(fazendaId: string): FazendaDaCarteira {
  return {
    fazendaId,
    nome: `Fazenda ${fazendaId}`,
    municipio: undefined,
    uf: undefined,
    clienteId: 'cliente-1',
    clienteNome: 'Cliente 1',
  };
}

function saude(fazendaId: string, nota: number): SaudeDaFazenda {
  return {
    fazendaId,
    clienteId: 'cliente-1',
    situacao: 'calculada',
    nota,
    faixa: nota >= 70 ? 'verde' : nota >= 40 ? 'amarelo' : 'vermelho',
    areas: SEM_AREA,
  };
}

function resumo(parcial: Partial<ResumoDaCarteira> = {}): ResumoDaCarteira {
  return { saudes: [], contratos: [], ultimasVisitas: [], alertas: [], ...parcial };
}

describe('D-624 · cliente em risco é saúde baixa com renovação em até 60 dias', () => {
  const contrato = (fim: string) => resumo({ contratos: [{ clienteId: 'cliente-1', fim }] });

  it('saúde em atenção ou crítica com renovação próxima está em risco', () => {
    const [atencao] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-02-01'), saudes: [saude('a', 55)] }, HOJE);
    const [critico] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-01-01'), saudes: [saude('a', 20)] }, HOJE);
    expect(atencao !== undefined && emRisco(atencao)).toBe(true);
    expect(critico !== undefined && emRisco(critico)).toBe(true);
  });

  it('saúde na meta, renovação longe ou sem nota não está em risco', () => {
    const [naMeta] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-01-01'), saudes: [saude('a', 90)] }, HOJE);
    const [longe] = clientesDaCarteira([fazenda('a')], { ...contrato('2027-06-01'), saudes: [saude('a', 20)] }, HOJE);
    const [semNota] = clientesDaCarteira([fazenda('a')], contrato('2027-01-01'), HOJE);
    expect([naMeta, longe, semNota].map((cliente) => cliente !== undefined && emRisco(cliente))).toEqual([
      false,
      false,
      false,
    ]);
  });
});
