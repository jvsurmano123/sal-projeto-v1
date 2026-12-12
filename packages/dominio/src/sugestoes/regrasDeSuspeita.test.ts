import { describe, expect, it } from 'vitest';
import type { EventoDoPacote, PacoteDoCampo } from '../campo/pacoteDoCampo.ts';
import type { PayloadsDoCampo } from '../campo/lancamento.ts';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import {
  DISTRIBUICOES_LIDAS_NO_HISTORICO,
  MINIMO_DE_DISTRIBUICOES_NO_HISTORICO,
  VEZES_ACIMA_DA_INSTRUCAO_DE_COCHO,
  VEZES_ACIMA_DA_MEDIANA_DO_COCHO,
  medianaDosSacos,
  suspeitasDaDistribuicao,
} from './regrasDeSuspeita.ts';

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 4,
  instrucaoSacos: null,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function distribuicao(mudancas: Partial<PayloadsDoCampo['distribuicao']>) {
  return lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO, ...mudancas } });
}

function anterior(numero: number, sacos: number, mudancas: Partial<EventoDoPacote> = {}): EventoDoPacote {
  return {
    id: `00000000-0000-4000-8030-${String(numero).padStart(12, '0')}`,
    tipo: 'distribuicao',
    diaFato: '2026-11-20',
    registradoEm: `2026-11-${String(numero).padStart(2, '0')}T10:00:00.000Z`,
    autorId: I.usuario,
    situacao: 'aceito',
    payload: { cochoId: I.cochoBuriti, loteId: I.loteGarrotes, sacos },
    ...mudancas,
  };
}

function comHistorico(eventos: ReadonlyArray<EventoDoPacote>): PacoteDoCampo {
  return pacoteDoCampoDeTeste({ eventos });
}

describe('D-653 · D-993 · regra "fora da faixa do tipo" da distribuição', () => {
  it('a faixa da distribuição vai até 3 vezes a instrução de cocho', () => {
    expect(VEZES_ACIMA_DA_INSTRUCAO_DE_COCHO).toBe(3);
  });

  it('marca quando os sacos passam de 3 vezes a instrução, e não marca no limite exato', () => {
    const pacote = pacoteDoCampoDeTeste();
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 7, instrucaoSacos: 2 }))).toEqual([
      { regra: 'fora_da_faixa', sacos: 7, referencia: 2, limite: 6 },
    ]);
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 6, instrucaoSacos: 2 }))).toEqual([]);
  });

  it('sem instrução de cocho, ou com instrução zero, não há faixa e nada é marcado', () => {
    const pacote = pacoteDoCampoDeTeste();
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 500, instrucaoSacos: null }))).toEqual([]);
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 500, instrucaoSacos: 0 }))).toEqual([]);
  });

  it('só a distribuição passa pelas regras', () => {
    const chuva = lancamentoDeTeste({
      tipo: 'chuva',
      payload: { retiroId: I.retiroNorte, leituras: [{ pluviometroId: I.pluviometro, milimetros: 500 }] },
    });
    expect(suspeitasDaDistribuicao(pacoteDoCampoDeTeste(), chuva)).toEqual([]);
  });
});

describe('D-653 · D-993 · regra "salto em relação ao histórico" do mesmo cocho e lote', () => {
  it('marca quando os sacos passam de 3 vezes a mediana das últimas distribuições', () => {
    expect(VEZES_ACIMA_DA_MEDIANA_DO_COCHO).toBe(3);
    const pacote = comHistorico([anterior(1, 4), anterior(2, 5), anterior(3, 6)]);
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 16 }))).toEqual([
      { regra: 'salto_no_historico', sacos: 16, referencia: 5, limite: 15 },
    ]);
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 15 }))).toEqual([]);
  });

  it('com menos de 3 distribuições anteriores não há base e nada é marcado', () => {
    expect(MINIMO_DE_DISTRIBUICOES_NO_HISTORICO).toBe(3);
    const pacote = comHistorico([anterior(1, 4), anterior(2, 4)]);
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 400 }))).toEqual([]);
  });

  it('ignora outro cocho, outro lote, lançamento não aceito e o próprio lançamento', () => {
    const atual = distribuicao({ sacos: 40 });
    const pacote = comHistorico([
      anterior(1, 4),
      anterior(2, 4),
      anterior(3, 4, { payload: { cochoId: 'outro', loteId: I.loteGarrotes, sacos: 4 } }),
      anterior(4, 4, { payload: { cochoId: I.cochoBuriti, loteId: 'outro', sacos: 4 } }),
      anterior(5, 4, { situacao: 'rejeitado' }),
      anterior(6, 40, { id: atual.id }),
    ]);
    expect(suspeitasDaDistribuicao(pacote, atual)).toEqual([]);
  });

  it('lê só as 10 distribuições mais recentes do cocho', () => {
    expect(DISTRIBUICOES_LIDAS_NO_HISTORICO).toBe(10);
    const antigas = [11, 12, 13, 14, 15].map((numero) => anterior(numero - 10, 100));
    const recentes = Array.from({ length: 10 }, (_, posicao) => anterior(posicao + 11, 2));
    const pacote = comHistorico([...antigas, ...recentes]);
    expect(suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 7 }))).toEqual([
      { regra: 'salto_no_historico', sacos: 7, referencia: 2, limite: 6 },
    ]);
  });

  it('as duas regras podem marcar o mesmo lançamento', () => {
    const pacote = comHistorico([anterior(1, 1), anterior(2, 1), anterior(3, 1)]);
    expect(
      suspeitasDaDistribuicao(pacote, distribuicao({ sacos: 50, instrucaoSacos: 1 })).map(({ regra }) => regra),
    ).toEqual(['fora_da_faixa', 'salto_no_historico']);
  });

  it('a mediana com número par de valores é a média dos dois do meio', () => {
    expect(medianaDosSacos([1, 10, 3, 4])).toBe(3.5);
    expect(medianaDosSacos([9, 1, 5])).toBe(5);
  });
});
