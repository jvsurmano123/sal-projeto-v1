import { describe, expect, it } from 'vitest';
import { autorizar, type AcaoNaFazenda, type PerfilDaFazenda, type UsuarioParaAutorizar } from './autorizar.ts';
import { MATRIZ_PADRAO_DE_PERMISSOES } from './matrizDePermissoes.ts';

const FAZENDA = { id: 'fazenda-boa-vista' };
const RETIRO_DO_CAPATAZ = 'retiro-sede';
const OUTRO_RETIRO = 'retiro-corrego';

function daFazenda(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id: 'usuario-1',
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA.id, perfil, retiros: [RETIRO_DO_CAPATAZ] }],
    equipeMaxima: [],
  };
}

function baixaSanitaria(retiroId: string): AcaoNaFazenda {
  return { tipo: 'dar_baixa_sanitaria', retiroId };
}

function trato(retiroId: string): AcaoNaFazenda {
  return { tipo: 'dar_baixa_de_tratos', retiroId };
}

describe('D-058 · D-057 · baixa sanitária: admin, gerente, capataz (nos retiros dele) e vaqueiro', () => {
  it('a linha da matriz segue a tabela padrão', () => {
    expect(MATRIZ_PADRAO_DE_PERMISSOES.dar_baixa_sanitaria).toEqual({
      admin: 'pode',
      gerente: 'pode',
      capataz: 'so_nos_retiros_dele',
      vaqueiro: 'pode',
      suplementador: 'nao_pode',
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

  it.each(['admin', 'gerente', 'vaqueiro'] as const)('%s dá baixa em qualquer retiro', (perfil) => {
    expect(autorizar(daFazenda(perfil), baixaSanitaria(OUTRO_RETIRO), FAZENDA).ok).toBe(true);
  });

  it('o capataz dá baixa no retiro dele e é recusado em outro retiro', () => {
    expect(autorizar(daFazenda('capataz'), baixaSanitaria(RETIRO_DO_CAPATAZ), FAZENDA).ok).toBe(true);
    expect(autorizar(daFazenda('capataz'), baixaSanitaria(OUTRO_RETIRO), FAZENDA)).toEqual({
      ok: false,
      erro: {
        codigo: 'retiro_fora_do_escopo',
        acao: 'dar_baixa_sanitaria',
        fazendaId: FAZENDA.id,
        retiroId: OUTRO_RETIRO,
      },
    });
  });

  it.each(['suplementador', 'leitura'] as const)('%s não dá baixa sanitária', (perfil) => {
    expect(autorizar(daFazenda(perfil), baixaSanitaria(RETIRO_DO_CAPATAZ), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'dar_baixa_sanitaria', fazendaId: FAZENDA.id },
    });
  });
});

describe('D-058 · D-057 · baixa de tratos culturais: admin, gerente e capataz (nos retiros dele)', () => {
  it('a linha da matriz segue a tabela padrão', () => {
    expect(MATRIZ_PADRAO_DE_PERMISSOES.dar_baixa_de_tratos).toEqual({
      admin: 'pode',
      gerente: 'pode',
      capataz: 'so_nos_retiros_dele',
      vaqueiro: 'nao_pode',
      suplementador: 'nao_pode',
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

  it.each(['admin', 'gerente'] as const)('%s lança o trato em qualquer retiro', (perfil) => {
    expect(autorizar(daFazenda(perfil), trato(OUTRO_RETIRO), FAZENDA).ok).toBe(true);
  });

  it('o capataz lança no retiro dele e é recusado em outro retiro', () => {
    expect(autorizar(daFazenda('capataz'), trato(RETIRO_DO_CAPATAZ), FAZENDA).ok).toBe(true);
    expect(autorizar(daFazenda('capataz'), trato(OUTRO_RETIRO), FAZENDA).ok).toBe(false);
  });

  it.each(['vaqueiro', 'suplementador', 'leitura'] as const)('%s não lança trato', (perfil) => {
    expect(autorizar(daFazenda(perfil), trato(RETIRO_DO_CAPATAZ), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'dar_baixa_de_tratos', fazendaId: FAZENDA.id },
    });
  });
});
