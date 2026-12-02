import { describe, expect, it } from 'vitest';
import { criarDias, type Dias } from '../compartilhado/dias.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import {
  cabecasDeTeste,
  diaDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
} from '../testes/index.ts';
import {
  celulaDoPan,
  diasDaInstrucao,
  instrucaoDeCocho,
  VERSAO_REGRA_DA_INSTRUCAO_DE_COCHO,
  type CategoriaNoCocho,
} from './instrucaoDeCocho.ts';
import type { CelulaDoPan, VersaoDoPan } from './pan.ts';
import { SEM_PESO_DO_SACO } from './sacos.ts';

function dias(quantidade: number): Dias {
  const resultado = criarDias(quantidade);
  if (!resultado.ok) {
    throw new ErroInterno(`dias inválidos: ${String(quantidade)}`);
  }
  return resultado.valor;
}

function comPlano(categoria: CategoriaAnimal, cabecas: number, gramas: number): CategoriaNoCocho {
  return {
    categoria,
    cabecas: cabecasDeTeste(cabecas),
    celula: { tipo: 'suplemento', suplemento: 'Mineral Máxima', consumo: gramasPorCabecaDiaDeTeste(gramas) },
  };
}

function semCelula(categoria: CategoriaAnimal, cabecas: number, celula: CelulaDoPan): CategoriaNoCocho {
  return { categoria, cabecas: cabecasDeTeste(cabecas), celula };
}

const SACO_DE_25_KG = pesoDoSacoDeTeste(25);

describe('D-083 · D-901 · instrução de cocho = Σ (cabeças × g/cab/dia do PAN) × dias, em sacos arredondados para cima', () => {
  it('250 garrotes × 100 g/cab/dia × 4 dias = 100 kg = 4 sacos de 25 kg', () => {
    expect(
      instrucaoDeCocho({ categorias: [comPlano('garrote', 250, 100)], dias: dias(4), pesoDoSaco: SACO_DE_25_KG }),
    ).toEqual({
      tipo: 'instrucao',
      quilos: 100,
      sacos: 4,
      categoriasSemPlano: [],
      versaoDaRegra: VERSAO_REGRA_DA_INSTRUCAO_DE_COCHO,
    });
  });

  it('cocho que atende duas categorias soma as duas: 200 garrotes × 100 g + 50 novilhas × 80 g, em 2 dias = 48 kg', () => {
    const instrucao = instrucaoDeCocho({
      categorias: [comPlano('garrote', 200, 100), comPlano('novilha', 50, 80)],
      dias: dias(2),
      pesoDoSaco: SACO_DE_25_KG,
    });

    expect(instrucao).toMatchObject({ tipo: 'instrucao', quilos: 48, sacos: 2 });
  });

  it('108 kg com saco de 25 kg são 4,32 sacos e viram 5: nunca falta suplemento (D-901)', () => {
    expect(
      instrucaoDeCocho({ categorias: [comPlano('garrote', 270, 100)], dias: dias(4), pesoDoSaco: SACO_DE_25_KG }),
    ).toMatchObject({ quilos: 108, sacos: 5 });
  });

  it('sem peso do saco na Embalagem a instrução fica em kg e "sem peso do saco", nunca 30 kg (D-905)', () => {
    expect(
      instrucaoDeCocho({ categorias: [comPlano('garrote', 250, 100)], dias: dias(4), pesoDoSaco: SEM_PESO_DO_SACO }),
    ).toMatchObject({ quilos: 100, sacos: SEM_PESO_DO_SACO });
  });

  it('categoria com "sem suplementação" no PAN entra com zero e não é "sem plano"', () => {
    expect(
      instrucaoDeCocho({
        categorias: [comPlano('garrote', 250, 100), semCelula('vaca_com_cria', 80, { tipo: 'sem_suplementacao' })],
        dias: dias(4),
        pesoDoSaco: SACO_DE_25_KG,
      }),
    ).toMatchObject({ tipo: 'instrucao', quilos: 100, categoriasSemPlano: [] });
  });
});

describe('D-305 · categoria sem item no PAN: "sem plano para esta categoria" e o lançamento é livre', () => {
  it('cocho só com categoria sem plano devolve "sem plano" com a categoria, sem quantidade', () => {
    expect(
      instrucaoDeCocho({
        categorias: [semCelula('boi_magro', 30, { tipo: 'vazia' })],
        dias: dias(4),
        pesoDoSaco: SACO_DE_25_KG,
      }),
    ).toEqual({ tipo: 'sem_plano', categoriasSemPlano: ['boi_magro'] });
  });

  it('categoria sem plano ao lado de uma com plano: a instrução conta só a planejada e avisa a sem plano', () => {
    expect(
      instrucaoDeCocho({
        categorias: [comPlano('garrote', 250, 100), semCelula('boi_magro', 30, { tipo: 'vazia' })],
        dias: dias(4),
        pesoDoSaco: SACO_DE_25_KG,
      }),
    ).toMatchObject({ tipo: 'instrucao', quilos: 100, sacos: 4, categoriasSemPlano: ['boi_magro'] });
  });

  it('a célula do PAN da categoria no mês vem da versão; sem célula é "vazia" (sem plano)', () => {
    const versao: VersaoDoPan = {
      ano: 2026,
      suplementos: [],
      celulas: [
        {
          categoria: 'garrote',
          mes: mesDoAnoDeTeste(12),
          cabecas: cabecasDeTeste(250),
          celula: { tipo: 'suplemento', suplemento: 'Mineral Máxima', consumo: gramasPorCabecaDiaDeTeste(100) },
        },
      ],
    };

    expect(celulaDoPan(versao, 'garrote', mesDoAnoDeTeste(12))).toEqual({
      tipo: 'suplemento',
      suplemento: 'Mineral Máxima',
      consumo: 100,
    });
    expect(celulaDoPan(versao, 'garrote', mesDoAnoDeTeste(11))).toEqual({ tipo: 'vazia' });
    expect(celulaDoPan(versao, 'novilha', mesDoAnoDeTeste(12))).toEqual({ tipo: 'vazia' });
  });
});

describe('D-083 · D-902 · dias desde a última distribuição', () => {
  it('conta os dias desde a última distribuição do cocho', () => {
    expect(
      diasDaInstrucao({
        ultimaDistribuicao: diaDeTeste('2026-11-28'),
        hoje: diaDeTeste('2026-12-02'),
        intervaloDaRota: dias(3),
      }),
    ).toEqual({ dias: 4, origem: 'desde_a_ultima_distribuicao' });
  });

  it('primeira distribuição do cocho usa o intervalo da rota, que o app pergunta já preenchido (D-902)', () => {
    expect(diasDaInstrucao({ hoje: diaDeTeste('2026-12-02'), intervaloDaRota: dias(3) })).toEqual({
      dias: 3,
      origem: 'intervalo_da_rota',
    });
  });

  it('distribuição no mesmo dia da anterior dá zero dias', () => {
    expect(
      diasDaInstrucao({
        ultimaDistribuicao: diaDeTeste('2026-12-02'),
        hoje: diaDeTeste('2026-12-02'),
        intervaloDaRota: dias(3),
      }),
    ).toEqual({ dias: 0, origem: 'desde_a_ultima_distribuicao' });
  });
});
