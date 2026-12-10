import { describe, expect, it } from 'vitest';
import {
  necessidadePorIngrediente,
  validarDietaPlanejada,
  type DietaPlanejadaInformada,
  type FaseDaDieta,
  type SistemaDaDieta,
} from './dietaPlanejada.ts';

function fase(alteracoes: Partial<FaseDaDieta> = {}): FaseDaDieta {
  return { nome: 'Adaptação', dias: 14, kgPorCabecaDia: 6.5, composicaoPct: { Milho: 70, Núcleo: 30 }, ...alteracoes };
}

const SISTEMA: SistemaDaDieta = {
  id: 'conf',
  nome: 'Confinamento',
  descricao: '',
  ingredientes: ['Milho', 'Núcleo'],
  fases: [fase(), fase({ nome: 'Terminação', dias: 86, kgPorCabecaDia: 8, composicaoPct: { Milho: 70, Núcleo: 30 } })],
  entradas: 100,
  origemDasEntradas: '',
  periodo: '',
  comprarAte: {},
};

const DIETA: DietaPlanejadaInformada = { sistemas: [SISTEMA] };

describe('D-122 · dieta planejada informada', () => {
  it('aceita a dieta completa com as fases somando 100% e todos os ingredientes', () => {
    expect(validarDietaPlanejada(DIETA)).toEqual({ ok: true, valor: DIETA });
  });

  it('recusa a dieta sem sistema', () => {
    expect(validarDietaPlanejada({ sistemas: [] })).toEqual({ ok: false, erro: { codigo: 'dieta_sem_sistema' } });
    expect(validarDietaPlanejada({})).toEqual({ ok: false, erro: { codigo: 'dieta_sem_sistema' } });
  });

  it('recusa o sistema sem fase', () => {
    const sistema = { ...SISTEMA, fases: [] };
    expect(validarDietaPlanejada({ sistemas: [sistema] })).toEqual({
      ok: false,
      erro: { codigo: 'sistema_sem_fase', sistemaId: 'conf' },
    });
  });

  it('recusa a fase com dias que não são inteiros positivos', () => {
    const sistema = { ...SISTEMA, fases: [fase({ dias: 2.5 })] };
    expect(validarDietaPlanejada({ sistemas: [sistema] })).toEqual({
      ok: false,
      erro: { codigo: 'fase_com_dias_invalidos', sistemaId: 'conf', fase: 'Adaptação' },
    });
  });

  it('recusa a fase com consumo por cabeça inválido', () => {
    const sistema = { ...SISTEMA, fases: [fase({ kgPorCabecaDia: 0 })] };
    expect(validarDietaPlanejada({ sistemas: [sistema] })).toEqual({
      ok: false,
      erro: { codigo: 'fase_com_consumo_invalido', sistemaId: 'conf', fase: 'Adaptação' },
    });
  });

  it('recusa a composição que não soma 100 e devolve a soma lida', () => {
    const sistema = { ...SISTEMA, fases: [fase({ composicaoPct: { Milho: 60, Núcleo: 30 } })] };
    expect(validarDietaPlanejada({ sistemas: [sistema] })).toEqual({
      ok: false,
      erro: { codigo: 'composicao_nao_soma_100', sistemaId: 'conf', fase: 'Adaptação', soma: 90 },
    });
  });

  it('recusa a fase sem a composição de um ingrediente do sistema', () => {
    const sistema = { ...SISTEMA, fases: [fase({ composicaoPct: { Milho: 100 } })] };
    expect(validarDietaPlanejada({ sistemas: [sistema] })).toEqual({
      ok: false,
      erro: { codigo: 'ingrediente_sem_composicao', sistemaId: 'conf', fase: 'Adaptação', ingrediente: 'Núcleo' },
    });
  });

  it('recusa a composição com ingrediente que o sistema não lista', () => {
    const sistema = { ...SISTEMA, fases: [fase({ composicaoPct: { Milho: 60, Núcleo: 30, Soja: 10 } })] };
    expect(validarDietaPlanejada({ sistemas: [sistema] })).toEqual({
      ok: false,
      erro: {
        codigo: 'composicao_com_ingrediente_desconhecido',
        sistemaId: 'conf',
        fase: 'Adaptação',
        ingrediente: 'Soja',
      },
    });
  });
});

describe('D-122 · necessidade de ingredientes do giro', () => {
  it('multiplica dias, kg por cabeça e participação de cada fase, aplica as entradas e converte para toneladas', () => {
    expect(necessidadePorIngrediente(SISTEMA)).toEqual([
      { ingrediente: 'Milho', toneladas: 54.53 },
      { ingrediente: 'Núcleo', toneladas: 23.37 },
    ]);
  });

  it('a fase sem a participação do ingrediente contribui com zero', () => {
    const sistema = { ...SISTEMA, fases: [fase({ composicaoPct: { Milho: 100 } })] };
    expect(necessidadePorIngrediente(sistema)).toEqual([
      { ingrediente: 'Milho', toneladas: 9.1 },
      { ingrediente: 'Núcleo', toneladas: 0 },
    ]);
  });
});
