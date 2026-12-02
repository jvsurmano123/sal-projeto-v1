import { describe, expect, it } from 'vitest';
import { diaDeTeste, diasDeTeste, mesDoAnoDeTeste } from '../testes/index.ts';
import { diasDeSafraMaisUsados, epocaDoDia } from './epocaDoDia.ts';

const NOVEMBRO = mesDoAnoDeTeste(11);

function epoca(dia: string, diasDeSafra = 150) {
  return epocaDoDia({ dia: diaDeTeste(dia), mesDeInicioDasAguas: NOVEMBRO, diasDeSafra: diasDeTeste(diasDeSafra) });
}

describe('D-919 · spec 0006 F-01 · época do dia da fazenda pelos meses de cada época', () => {
  it.each(['2026-11-01', '2026-12-02', '2027-01-15', '2027-03-31'])('%s fica nas águas (nov a mar)', (dia) => {
    expect(epoca(dia)).toEqual({ ok: true, valor: 'aguas' });
  });

  it.each(['2027-04-01', '2027-07-20', '2026-10-31'])('%s fica na seca (abr a out)', (dia) => {
    expect(epoca(dia)).toEqual({ ok: true, valor: 'seca' });
  });

  it('com 120 dias de safra, março já é seca', () => {
    expect(epoca('2027-03-10', 120)).toEqual({ ok: true, valor: 'seca' });
  });

  it('dias de safra sem mês numa das épocas é erro do calendário', () => {
    expect(epoca('2027-03-10', 0)).toEqual({ ok: false, erro: { codigo: 'epoca_sem_mes', diasDeSafra: 0 } });
  });
});

describe('D-916 · dias de águas da fazenda: os dias de safra mais usados nos pastos', () => {
  it('vence o valor que mais pastos usam', () => {
    expect(diasDeSafraMaisUsados([diasDeTeste(150), diasDeTeste(120), diasDeTeste(150)])).toBe(150);
  });

  it('no empate, fica o primeiro que aparece', () => {
    expect(diasDeSafraMaisUsados([diasDeTeste(120), diasDeTeste(150)])).toBe(120);
  });

  it('sem pasto com parâmetros, não há dias de safra', () => {
    expect(diasDeSafraMaisUsados([])).toBeUndefined();
  });
});
