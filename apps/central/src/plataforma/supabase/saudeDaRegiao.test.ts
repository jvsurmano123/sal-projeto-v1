import { describe, expect, it } from 'vitest';
import { saudesPreferindoACompleta } from './saudeDaRegiao.ts';

const AREAS = { nutricao: 'sem_base' };

describe('D-643 · saúde da gestão regional', () => {
  it('quem lê a completa (gestor e diretoria) vê a nota com satisfação, sem repetir a fazenda', () => {
    const saudes = saudesPreferindoACompleta(
      [{ fazenda_id: 'f1', cliente_id: 'c1', situacao: 'calculada', nota: 80, faixa: 'verde', areas: AREAS }],
      [
        {
          fazenda_id: 'f1',
          cliente_id: 'c1',
          situacao: 'calculada',
          nota_sem_satisfacao: 76,
          faixa_sem_satisfacao: 'verde',
          areas: AREAS,
        },
      ],
    );

    expect(saudes.map(({ fazenda_id, nota }) => [fazenda_id, nota])).toEqual([['f1', 80]]);
  });

  it('a diretoria técnica, que não lê a completa, vê a nota sem satisfação', () => {
    const saudes = saudesPreferindoACompleta(
      [],
      [
        {
          fazenda_id: 'f1',
          cliente_id: 'c1',
          situacao: 'calculada',
          nota_sem_satisfacao: 38,
          faixa_sem_satisfacao: 'vermelho',
          areas: AREAS,
        },
      ],
    );

    expect(saudes).toEqual([
      { fazenda_id: 'f1', cliente_id: 'c1', situacao: 'calculada', nota: 38, faixa: 'vermelho', areas: AREAS },
    ]);
  });
});
