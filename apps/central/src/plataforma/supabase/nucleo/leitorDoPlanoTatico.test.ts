import { describe, expect, it } from 'vitest';
import {
  montarPlanoTaticoDaTela,
  planoVazioDaTela,
  type GiroDoPlano,
  type LinhaDaVersaoDoPlano,
} from './planoTaticoDaTela.ts';

const CATEGORIAS = [
  { id: 'cat-garrote', codigo: 'garrote', nome: 'Garrote' },
  { id: 'cat-vaca', codigo: 'vaca', nome: 'Vaca' },
];

function conteudo(cabecas: number) {
  return {
    periodo: '2027',
    capacidadeDoConfinamento: 1000,
    sistemaDoConfinamento: 'confinamento',
    sistemas: [{ id: 'confinamento', nome: 'Confinamento', diasPadrao: 100, capacidade: 1000, ativo: true }],
    entradas: [
      {
        id: 'e1',
        categoriaId: 'cat-garrote',
        sistemaId: 'confinamento',
        data: '05/01/27',
        cabecas,
        dias: 100,
        situacao: 'planejada',
        cabecasReais: null,
      },
    ],
    meses: [],
  };
}

const PUBLICADA: LinhaDaVersaoDoPlano = {
  id: 'v1',
  numero: 1,
  estado: 'publicada',
  vigente_desde: '2027-01-10',
  entrada: conteudo(300),
};

const RASCUNHO: LinhaDaVersaoDoPlano = {
  id: 'v2',
  numero: 2,
  estado: 'rascunho',
  vigente_desde: null,
  entrada: conteudo(350),
};

function montar(
  conteudoDoPlano: unknown,
  versions: ReadonlyArray<LinhaDaVersaoDoPlano>,
  giros: ReadonlyArray<GiroDoPlano> = [],
) {
  return montarPlanoTaticoDaTela({
    ano: 2027,
    revisao: 3,
    categorias: CATEGORIAS,
    versions,
    giros,
    publicada: versions.find((versao) => versao.estado === 'publicada'),
    conteudo: conteudoDoPlano,
  });
}

describe('T-240 · D-357 · o Plano Tático lê o rascunho, que sobrevive ao recarregar', () => {
  it('o rascunho vence a versão publicada e traz a revisão e as categorias da lista Máxima', () => {
    const lido = montar(RASCUNHO.entrada, [PUBLICADA, RASCUNHO]);

    expect(lido.revisao).toBe(3);
    expect(lido.versaoPublicada).toBe(1);
    expect(lido.entradas[0]?.cabecas).toBe(350);
    expect(lido.categorias.map((categoria) => categoria.codigo)).toEqual(['garrote', 'vaca']);
    expect(lido.versoes).toEqual([{ versao: 1, nota: 'Vigente desde 10/01/2027' }]);
  });

  it('marca a entrada como realizada quando o lote entrou na terminação (D-124)', () => {
    const lido = montar(RASCUNHO.entrada, [PUBLICADA, RASCUNHO], [{ data: '2027-01-05', cabecas: 296 }]);

    expect(lido.entradas[0]?.situacao).toBe('realizada');
    expect(lido.entradas[0]?.cabecasReais).toBe(296);
    expect(lido.entradas[0]?.data).toBe('05/01/27');
  });

  it('D-1026 · a entrada traz a categoria e o peso médio quando o plano informa, e nulo quando não', () => {
    const base = conteudo(300);
    const comPeso = { ...base, entradas: [{ ...base.entradas[0], pesoMedioKg: 380 }] };

    expect(montar(comPeso, [PUBLICADA]).entradas[0]).toMatchObject({ categoriaId: 'cat-garrote', pesoMedioKg: 380 });
    expect(montar(base, [PUBLICADA]).entradas[0]?.pesoMedioKg).toBeNull();
  });

  it('sem documento, devolve o plano vazio com as categorias da lista Máxima', () => {
    const lido = planoVazioDaTela(2027, CATEGORIAS);

    expect(lido.versaoPublicada).toBe(0);
    expect(lido.sistemas).toEqual([]);
    expect(lido.categorias).toHaveLength(2);
  });
});
