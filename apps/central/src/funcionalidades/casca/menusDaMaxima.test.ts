import { describe, expect, it } from 'vitest';
import { CAMINHO_DA_CARTEIRA, CAMINHOS_DA_MAXIMA as C } from './caminhos.ts';
import { gruposDoMenu } from './menusDaMaxima.ts';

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
    expect(destinos('consultor')).toEqual(
      expect.arrayContaining([CAMINHO_DA_CARTEIRA, C.previsaoDeNucleo]),
    );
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
});
