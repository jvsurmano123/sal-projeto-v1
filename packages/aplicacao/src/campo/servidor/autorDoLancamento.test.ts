import { describe, expect, it } from 'vitest';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { jaGravadoNoPacote } from './autorDoLancamento.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const OUTRA_PESSOA = '00000000-0000-4000-8018-000000000099';

describe('D-987 · autor do lançamento', () => {
  it('considera já gravado o evento de qualquer autor e deixa o servidor decidir', () => {
    const lancamento = lancamentoDeTeste(DISTRIBUICAO, { autorId: OUTRA_PESSOA });
    const pacote = pacoteDoCampoDeTeste({
      versoes: {},
      eventos: [
        {
          id: lancamento.id,
          tipo: lancamento.tipo,
          diaFato: lancamento.diaFato,
          registradoEm: lancamento.registradoEm,
          autorId: OUTRA_PESSOA,
          situacao: 'aceito',
          payload: lancamento.payload,
        },
      ],
    });
    expect(jaGravadoNoPacote(pacote, lancamento)).toBe(true);
  });
});
