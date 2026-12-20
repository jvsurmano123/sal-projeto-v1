import { describe, expect, it } from 'vitest';
import { CAMINHO_DA_CARTEIRA, CAMINHOS_DA_MAXIMA as C } from './caminhos.ts';
import { atalhosDoCelular, gruposDoMenu, menuDoNucleo } from './menusDaMaxima.ts';

function destinos(papel: Parameters<typeof gruposDoMenu>[0][number]): ReadonlyArray<string> {
  return gruposDoMenu([papel]).flatMap(({ itens }) => itens.map(({ para }) => para));
}

function rotulosDoGrupo(papel: Parameters<typeof gruposDoMenu>[0][number], titulo: string): ReadonlyArray<string> {
  return (
    gruposDoMenu([papel])
      .find((grupo) => grupo.titulo === titulo)
      ?.itens.map(({ rotulo }) => rotulo) ?? []
  );
}

describe('S-01 · menu lateral por papel (inventário 1.2)', () => {
  it('o consultor abre a própria carteira e a própria previsão de núcleo', () => {
    expect(destinos('consultor')).toEqual(expect.arrayContaining([CAMINHO_DA_CARTEIRA, C.previsaoDeNucleo]));
    expect(destinos('consultor')).not.toContain(C.carteiraDaRegiao);
  });

  it('T-301 e T-302 · para o gestor, Carteira e Previsão de núcleo abrem a visão da região', () => {
    expect(destinos('gestor')).toEqual(expect.arrayContaining([C.carteiraDaRegiao, C.nucleoDaRegiao]));
    expect(destinos('gestor')).not.toContain(CAMINHO_DA_CARTEIRA);
  });

  it('o bloco Gestão segue o Paper, sem itens repetidos da carteira', () => {
    expect(rotulosDoGrupo('gestor', 'Gestão')).toEqual([
      'Equipe',
      'Aprovações',
      'Contratos e renovações',
      'Capacidade e custo',
      'Satisfação',
      'Relatório gerencial',
    ]);
  });

  it('D-1038 · a diretoria técnica não vê Margem por cliente no menu, mas continua com Custo de IA', () => {
    expect(destinos('diretoria')).toContain(C.margem);
    expect(destinos('diretoria_tecnica')).not.toContain(C.margem);
    expect(destinos('diretoria_tecnica')).toContain(C.custoDeIa);
  });

  it('D-999 · só o papel suporte vê o Suporte, no menu completo, no núcleo e nos atalhos', () => {
    expect(destinos('suporte')).toEqual([C.suporte]);
    expect(destinos('diretoria')).not.toContain(C.suporte);
    expect(menuDoNucleo(['suporte']).flatMap(({ itens }) => itens.map(({ para }) => para))).toEqual([C.suporte]);
    expect(menuDoNucleo(['consultor']).flatMap(({ itens }) => itens.map(({ para }) => para))).toEqual([
      CAMINHO_DA_CARTEIRA,
    ]);
    expect(atalhosDoCelular(['suporte']).map(({ rotulo }) => rotulo)).toEqual(['Suporte']);
  });
});
