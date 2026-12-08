import { describe, expect, it } from 'vitest';
import { VERSAO_DO_PAYLOAD_DO_CAMPO } from '@central/dominio';
import { esquemaDoLancamentoDoCampo, type LancamentoRecebidoDoCampo } from './lancamento.ts';
import { converterParaAVersaoAtual } from './versaoDoPayload.ts';

const DISTRIBUICAO = {
  id: '01900000-0000-7000-9000-000000000001',
  fazendaId: '01900000-0000-7000-9000-000000000002',
  diaFato: '2026-12-02',
  registradoEm: '2026-12-02T10:00:00.000Z',
  regraVersao: '1',
  versoesConhecidas: {},
  tipo: 'distribuicao' as const,
  payload: {    cochoId: '01900000-0000-7000-9000-000000000003',
    loteId: '01900000-0000-7000-9000-000000000004',
    suplementoId: '01900000-0000-7000-9000-000000000005',
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje' as const,
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

function recebido(payloadVersao: number): LancamentoRecebidoDoCampo {
  const lido = esquemaDoLancamentoDoCampo.parse({ ...DISTRIBUICAO, payloadVersao });
  return lido;
}

describe('ENG-093 · a fila antiga continua entrando depois da mudança do contrato', () => {
  it('aceita a versão atual e as anteriores no esquema do evento', () => {
    expect([1, 2, VERSAO_DO_PAYLOAD_DO_CAMPO].map((versao) => recebido(versao).payloadVersao)).toEqual([1, 2, 3]);
  });

  it('converte a versão anterior para a atual sem perder o payload', () => {
    const atual = converterParaAVersaoAtual(recebido(1));
    expect(atual).toMatchObject({
      payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
      tipo: 'distribuicao',
      payload: DISTRIBUICAO.payload,
    });
  });

  it('uma versão futura é recusada no esquema', () => {
    expect(esquemaDoLancamentoDoCampo.safeParse({ ...DISTRIBUICAO, payloadVersao: 4 }).success).toBe(false);
  });

  it('a conversão também recusa uma versão sem conversor', () => {
    expect(converterParaAVersaoAtual({ ...DISTRIBUICAO, payloadVersao: 9 })).toEqual({
      codigo: 'payload_versao_desconhecida',
      versao: 9,
    });
  });
});
