import { describe, expect, it } from 'vitest';
import { MATRIZ_DOS_PADROES_MAXIMA, MATRIZ_PADRAO_DE_PERMISSOES } from './matrizDePermissoes.ts';

describe('D-058 · ENG-222 · a matriz padrão é dado: uma linha por ação, uma coluna por papel', () => {
  it('a linha "cocho/sal (distribuição)" é a da D-058, com o capataz limitado aos retiros dele (D-057)', () => {
    expect(MATRIZ_PADRAO_DE_PERMISSOES.lancar_distribuicao).toEqual({
      admin: 'pode',
      gerente: 'pode',
      capataz: 'so_nos_retiros_dele',
      vaqueiro: 'nao_pode',
      suplementador: 'pode',
      leitura: 'nao_pode',
      dono_cliente: 'pode',
      consultor_responsavel: 'nao_pode',
      consultor_secundario: 'nao_pode',
      gestor_regiao: 'nao_pode',
      diretoria: 'nao_pode',
      diretoria_tecnica: 'nao_pode',
      suporte: 'nao_pode',
    });
  });

  it('todo papel com vínculo vê a fazenda, e o suporte não tem vínculo nem carteira', () => {
    const { suporte, ...comVinculo } = MATRIZ_PADRAO_DE_PERMISSOES.ver_a_fazenda;
    expect(new Set(Object.values(comVinculo))).toEqual(new Set(['pode']));
    expect(suporte).toBe('nao_pode');
  });

  it('D-999 · o suporte não pode nenhuma ação: a tela dele é a de Suporte (E15)', () => {
    expect(new Set(Object.values(MATRIZ_PADRAO_DE_PERMISSOES).map((linha) => linha.suporte))).toEqual(
      new Set(['nao_pode']),
    );
  });
});

describe('D-040 · D-339 · D-910 · ENG-222 · as linhas do núcleo entram na mesma matriz', () => {
  const SO_A_FAZENDA_E_A_LIDERANCA_NAO = {
    admin: 'nao_pode',
    gerente: 'nao_pode',
    capataz: 'nao_pode',
    vaqueiro: 'nao_pode',
    suplementador: 'nao_pode',
    leitura: 'nao_pode',
    dono_cliente: 'nao_pode',
    gestor_regiao: 'nao_pode',
    diretoria: 'nao_pode',
    diretoria_tecnica: 'nao_pode',
    suporte: 'nao_pode',
  };

  it.each([
    'editar_lotacao',
    'editar_planejamento_forrageiro',
    'editar_pan',
    'editar_plano_tatico',
    'editar_calendario_sanitario',
    'editar_tratos',
    'ajustar_parametros_do_pasto',
    'ajustar_padrao_da_fazenda',
    'registrar_vedacao',
    'cadastrar_pasto',
    'corrigir_categoria_do_lote',
  ] as const)('a linha %s é dos dois consultores do vínculo', (acao) => {
    expect(MATRIZ_PADRAO_DE_PERMISSOES[acao]).toEqual({
      ...SO_A_FAZENDA_E_A_LIDERANCA_NAO,
      consultor_responsavel: 'pode',
      consultor_secundario: 'pode',
    });
  });

  it.each([
    'publicar_lotacao',
    'publicar_planejamento_forrageiro',
    'publicar_pan',
    'publicar_plano_tatico',
    'publicar_calendario_sanitario',
    'publicar_tratos',
  ] as const)('a linha %s é só do consultor responsável (D-339)', (acao) => {
    expect(MATRIZ_PADRAO_DE_PERMISSOES[acao]).toEqual({
      ...SO_A_FAZENDA_E_A_LIDERANCA_NAO,
      consultor_responsavel: 'pode',
      consultor_secundario: 'nao_pode',
    });
  });
});

describe('D-046 · os padrões Máxima têm matriz por papel na equipe Máxima', () => {
  it.each(['editar_padroes_maxima', 'publicar_padroes_maxima'] as const)(
    'a linha %s é só da diretoria técnica',
    (acao) => {
      expect(MATRIZ_DOS_PADROES_MAXIMA[acao]).toEqual({
        consultor: 'nao_pode',
        gestor: 'nao_pode',
        diretoria: 'nao_pode',
        diretoria_tecnica: 'pode',
        suporte: 'nao_pode',
      });
    },
  );
});
