import { describe, expect, it } from 'vitest';
import {
  entradasComRealizado,
  validarPlanoTatico,
  type EntradaDoPlanoTatico,
  type SistemaDoPlanoTatico,
} from './planoTatico.ts';

const CATEGORIAS = ['garrote', 'novilha', 'boi_terminacao'];

const CONFINAMENTO: SistemaDoPlanoTatico = {
  id: 'confinamento',
  nome: 'Confinamento',
  diasPadrao: 100,
  capacidade: 500,
  ativo: true,
};

function entrada(parcial: Partial<EntradaDoPlanoTatico> = {}): EntradaDoPlanoTatico {
  return {
    id: 'e1',
    categoriaId: 'garrote',
    sistemaId: 'confinamento',
    data: '2027-01-05',
    cabecas: 300,
    dias: 100,
    situacao: 'planejada',
    cabecasReais: null,
    ...parcial,
  };
}

function plano(entradas: ReadonlyArray<EntradaDoPlanoTatico>, sistemas = [CONFINAMENTO]) {
  return { capacidadeDoConfinamento: 500, sistemas, entradas };
}

describe('D-358 · o Plano Tático só aceita a categoria da lista Máxima', () => {
  it('aceita a entrada com categoria da lista e dentro da capacidade', () => {
    expect(validarPlanoTatico(plano([entrada()]), CATEGORIAS).ok).toBe(true);
  });

  it('recusa a categoria fora da lista, com o motivo e a entrada', () => {
    expect(validarPlanoTatico(plano([entrada({ categoriaId: 'categoria_inventada' })]), CATEGORIAS)).toEqual({
      ok: false,
      erro: { codigo: 'categoria_fora_do_padrao', entradaId: 'e1', categoriaId: 'categoria_inventada' },
    });
  });

  it('recusa a entrada sem categoria', () => {
    expect(validarPlanoTatico(plano([entrada({ categoriaId: null })]), CATEGORIAS)).toEqual({
      ok: false,
      erro: { codigo: 'entrada_sem_categoria', entradaId: 'e1' },
    });
  });

  it('recusa a entrada acima da capacidade informada do sistema', () => {
    expect(validarPlanoTatico(plano([entrada({ cabecas: 501 })]), CATEGORIAS)).toEqual({
      ok: false,
      erro: {
        codigo: 'entrada_acima_da_capacidade',
        entradaId: 'e1',
        sistemaId: 'confinamento',
        cabecas: 501,
        capacidade: 500,
      },
    });
  });

  it('recusa quando a soma das entradas do sistema passa da capacidade', () => {
    const duas = [entrada({ id: 'e1', cabecas: 300 }), entrada({ id: 'e2', data: '2027-02-05', cabecas: 300 })];
    expect(validarPlanoTatico(plano(duas), CATEGORIAS)).toEqual({
      ok: false,
      erro: { codigo: 'sistema_acima_da_capacidade', sistemaId: 'confinamento', cabecas: 600, capacidade: 500 },
    });
  });

  it('a entrada cancelada não entra na conta da capacidade', () => {
    const duas = [
      entrada({ id: 'e1', cabecas: 300 }),
      entrada({ id: 'e2', data: '2027-02-05', cabecas: 300, situacao: 'cancelada' }),
    ];
    expect(validarPlanoTatico(plano(duas), CATEGORIAS).ok).toBe(true);
  });

  it('recusa cabeças que não são inteiro positivo e sistema que não existe', () => {
    expect(validarPlanoTatico(plano([entrada({ cabecas: 0 })]), CATEGORIAS)).toEqual({
      ok: false,
      erro: { codigo: 'entrada_com_cabecas_invalidas', entradaId: 'e1', cabecas: 0 },
    });
    expect(validarPlanoTatico(plano([entrada({ sistemaId: 'sumiu' })]), CATEGORIAS)).toEqual({
      ok: false,
      erro: { codigo: 'entrada_sem_sistema', entradaId: 'e1', sistemaId: 'sumiu' },
    });
  });
});

describe('D-124 · a entrada vira realizada sozinha quando o lote entra na terminação', () => {
  it('marca a entrada planejada com as cabeças reais do lote que entrou', () => {
    const resultado = entradasComRealizado(
      [entrada()],
      [{ sistemaId: 'confinamento', data: '2027-01-05', cabecas: 296 }],
    );

    expect(resultado).toEqual([entrada({ situacao: 'realizada', cabecasReais: 296 })]);
  });

  it('não mexe na entrada de outro dia, na cancelada nem na já realizada', () => {
    const entradas = [
      entrada({ id: 'outro-dia', data: '2027-02-05' }),
      entrada({ id: 'cancelada', situacao: 'cancelada' }),
      entrada({ id: 'ja-realizada', situacao: 'realizada', cabecasReais: 200 }),
    ];

    expect(entradasComRealizado(entradas, [{ sistemaId: 'confinamento', data: '2027-01-05', cabecas: 296 }])).toEqual(
      entradas,
    );
  });
});
