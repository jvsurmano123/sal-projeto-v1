import { describe, expect, it } from 'vitest';
import { acoesVisiveisPara, veTodasAsAcoesDaFazenda } from './hierarquiaDasAcoes.ts';

const ACESSOS = [
  { responsavelId: 'dono', titulo: 'Do dono' },
  { responsavelId: 'gerente', titulo: 'Do gerente' },
  { responsavelId: 'capataz', titulo: 'Do capataz' },
  { responsavelId: 'equipe-do-capataz', titulo: 'Do vaqueiro do retiro do capataz' },
  { responsavelId: 'vaqueiro-fora', titulo: 'Do vaqueiro de outro retiro' },
  { responsavelId: 'leitura', titulo: 'Do leitor' },
];

const CAPATAZ = { usuarioId: 'capataz', perfil: 'capataz' as const, retiros: ['mata'] };

const EQUIPE = [
  { usuarioId: 'capataz', retiros: ['mata'], ativo: true },
  { usuarioId: 'equipe-do-capataz', retiros: ['mata', 'sede'], ativo: true },
  { usuarioId: 'vaqueiro-fora', retiros: ['brejao'], ativo: true },
  { usuarioId: 'desligado-do-retiro', retiros: ['mata'], ativo: false },
];

describe('D-955 · o plano de ação segue a hierarquia da fazenda', () => {
  it('dono, admin e gerente veem todas as ações da fazenda', () => {
    expect(veTodasAsAcoesDaFazenda('dono_cliente')).toBe(true);
    expect(veTodasAsAcoesDaFazenda('admin')).toBe(true);
    expect(veTodasAsAcoesDaFazenda('gerente')).toBe(true);
    expect(veTodasAsAcoesDaFazenda('capataz')).toBe(false);
    expect(veTodasAsAcoesDaFazenda('leitura')).toBe(false);
  });

  it('o capataz vê as dos seus retiros, inclusive a dele, e não a de outro retiro', () => {
    const visiveis = acoesVisiveisPara(ACESSOS, CAPATAZ, EQUIPE).map((acao) => acao.responsavelId);
    expect(visiveis).toEqual(['capataz', 'equipe-do-capataz']);
  });

  it('o capataz sem retiro nenhum vê só as atribuídas a ele', () => {
    const visiveis = acoesVisiveisPara(ACESSOS, { ...CAPATAZ, retiros: [] }, EQUIPE).map((acao) => acao.responsavelId);
    expect(visiveis).toEqual(['capataz']);
  });

  it('o funcionário vê só as atribuídas a ele', () => {
    for (const perfil of ['vaqueiro', 'suplementador', 'leitura'] as const) {
      const visiveis = acoesVisiveisPara(ACESSOS, { usuarioId: 'leitura', perfil, retiros: ['mata'] }, EQUIPE).map(
        (acao) => acao.responsavelId,
      );
      expect(visiveis).toEqual(['leitura']);
    }
  });

  it('o capataz do Brejão vê só a dele: o vaqueiro da Mata é de outro retiro', () => {
    const visiveis = acoesVisiveisPara(
      ACESSOS,
      { usuarioId: 'vaqueiro-fora', perfil: 'capataz', retiros: ['brejao'] },
      EQUIPE,
    ).map((acao) => acao.responsavelId);
    expect(visiveis).toEqual(['vaqueiro-fora']);
  });
});
