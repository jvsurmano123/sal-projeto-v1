import { describe, expect, it } from 'vitest';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import {
  cabecasDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '../testes/index.ts';
import { SEM_PRECO } from './custoDoSuplemento.ts';
import {
  calcularPan,
  type CelulaDoPan,
  type CelulaPlanejada,
  type SuplementoDaVersao,
  type VersaoDoPan,
} from './pan.ts';
import { totaisDasCategorias, totaisDosMeses, totalDoAno } from './totaisDoPan.ts';

const JANEIRO = 1;
const FEVEREIRO = 2;
const JULHO = 7;
const MESES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const SEM_SUPLEMENTACAO: CelulaDoPan = { tipo: 'sem_suplementacao' };

const MINERAL_M: SuplementoDaVersao = {
  suplemento: 'mineral-m',
  pesoDoSaco: pesoDoSacoDeTeste(25),
  custoPorKg: reaisPorKgDeTeste(2.8),
};

const PROTEINADO_P: SuplementoDaVersao = {
  suplemento: 'proteinado-p',
  pesoDoSaco: pesoDoSacoDeTeste(30),
  custoPorKg: reaisPorKgDeTeste(2.9),
};

function com(suplemento: string, gramas: number): CelulaDoPan {
  return { tipo: 'suplemento', suplemento, consumo: gramasPorCabecaDiaDeTeste(gramas) };
}

function linha(
  categoria: CategoriaAnimal,
  cabecas: number,
  celulaDoMes: (mes: number) => CelulaDoPan,
): ReadonlyArray<CelulaPlanejada> {
  return MESES.map((mes) => ({
    categoria,
    mes: mesDoAnoDeTeste(mes),
    cabecas: cabecasDeTeste(cabecas),
    celula: celulaDoMes(mes),
  }));
}

function versaoDoExemplo(suplementos: ReadonlyArray<SuplementoDaVersao> = [MINERAL_M, PROTEINADO_P]): VersaoDoPan {
  return {
    ano: 2027,
    suplementos,
    celulas: [
      ...linha('garrote', 250, (mes) => {
        if (mes === JANEIRO || mes === FEVEREIRO) return com('mineral-m', 100);
        return mes === JULHO ? com('proteinado-p', 1000) : SEM_SUPLEMENTACAO;
      }),
      ...linha('vaca_com_cria', 180, (mes) =>
        [JANEIRO, FEVEREIRO, JULHO].includes(mes) ? com('mineral-m', 80) : SEM_SUPLEMENTACAO,
      ),
      ...linha('bezerro_mamando', 150, () => SEM_SUPLEMENTACAO),
    ],
  };
}

function calculoDe(versao: VersaoDoPan) {
  const calculado = calcularPan(versao);
  if (!calculado.ok) throw new Error(calculado.erro.codigo);
  return calculado.valor;
}

describe('spec 0006 (R-05, R-07) · total do mês no rodapé da grade do PAN', () => {
  it('soma kg e R$ de todos os suplementos do mês: janeiro do exemplo dá 1.221,4 kg e R$ 3.419,92', () => {
    const meses = totaisDosMeses(calculoDe(versaoDoExemplo()));

    expect(meses.find(({ mes }) => mes === JANEIRO)).toEqual({
      mes: JANEIRO,
      quilos: 1221.4,
      custoConhecido: 3419.92,
      temSuplementoSemPreco: false,
    });
    expect(meses.find(({ mes }) => mes === JULHO)).toEqual({
      mes: JULHO,
      quilos: 8196.4,
      custoConhecido: 23724.92,
      temSuplementoSemPreco: false,
    });
  });

  it('só traz os meses com consumo planejado', () => {
    expect(totaisDosMeses(calculoDe(versaoDoExemplo())).map(({ mes }) => mes)).toEqual([JANEIRO, FEVEREIRO, JULHO]);
  });

  it('D-921 · suplemento "sem preço" fica fora do R$ e o total avisa, sem inventar número', () => {
    const semPreco = { ...MINERAL_M, custoPorKg: SEM_PRECO };

    const meses = totaisDosMeses(calculoDe(versaoDoExemplo([semPreco, PROTEINADO_P])));

    expect(meses.find(({ mes }) => mes === JULHO)).toEqual({
      mes: JULHO,
      quilos: 8196.4,
      custoConhecido: 22475,
      temSuplementoSemPreco: true,
    });
  });

  it('total do ano soma os totais de cada suplemento', () => {
    expect(totalDoAno(calculoDe(versaoDoExemplo()))).toEqual({
      quilos: 10521,
      custoConhecido: 30233.8,
      temSuplementoSemPreco: false,
    });
  });
});

describe('spec 0006 (P-01, R-02) · coluna Ano da grade: média de cabeças e kg da categoria', () => {
  it('dá a média de cabeças dos 12 meses e o kg do ano de cada categoria', () => {
    expect(totaisDasCategorias(versaoDoExemplo())).toEqual([
      { categoria: 'garrote', mediaDeCabecas: 250, quilos: 9225 },
      { categoria: 'vaca_com_cria', mediaDeCabecas: 180, quilos: 1296 },
      { categoria: 'bezerro_mamando', mediaDeCabecas: 150, quilos: 0 },
    ]);
  });
});
