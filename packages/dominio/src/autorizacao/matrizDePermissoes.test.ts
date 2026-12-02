import { describe, expect, it } from 'vitest';
import { MATRIZ_PADRAO_DE_PERMISSOES } from './matrizDePermissoes';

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
    });
  });

  it('todo papel com vínculo vê a fazenda: é o mesmo escopo do RLS (ADR 0009)', () => {
    expect(new Set(Object.values(MATRIZ_PADRAO_DE_PERMISSOES.ver_a_fazenda))).toEqual(new Set(['pode']));
  });
});
