import { describe, expect, it } from 'vitest';
import { acoesDaHierarquia, type MembroLidoDaEquipe, type RetratoDaHierarquia } from './acoesDaHierarquia.ts';

type AcaoDeTeste = { readonly id: string; readonly responsavelId: string };

type MembroDeTeste = {
  readonly usuarioId: string;
  readonly perfil: string;
  readonly retiros?: ReadonlyArray<string>;
  readonly situacao?: 'ativo' | 'inativo';
};

function acao(id: string, responsavelId: string): AcaoDeTeste {
  return { id, responsavelId };
}

function membro({ usuarioId, perfil, retiros = [], situacao = 'ativo' }: MembroDeTeste): MembroLidoDaEquipe {
  return { usuarioId, perfil, retiros, ativo: situacao === 'ativo' };
}

function retrato(
  usuarioId: string,
  papelDoVinculo: string | null,
  equipe: ReadonlyArray<MembroLidoDaEquipe>,
): RetratoDaHierarquia {
  return { usuarioId, papelDoVinculo, equipe };
}

function ids(acoes: ReadonlyArray<AcaoDeTeste>): ReadonlyArray<string> {
  return acoes.map(({ id }) => id);
}

const ACOES = [
  acao('a1', 'dono'),
  acao('a2', 'gerente'),
  acao('a3', 'capataz'),
  acao('a4', 'vaqueiro-do-retiro'),
  acao('a5', 'vaqueiro-de-outro-retiro'),
  acao('a6', 'vaqueiro-inativo'),
  acao('a7', 'sem-vinculo'),
];

const EQUIPE = [
  membro({ usuarioId: 'dono', perfil: 'admin', retiros: ['r1', 'r2'] }),
  membro({ usuarioId: 'gerente', perfil: 'gerente', retiros: ['r1'] }),
  membro({ usuarioId: 'capataz', perfil: 'capataz', retiros: ['r3'] }),
  membro({ usuarioId: 'vaqueiro-do-retiro', perfil: 'vaqueiro', retiros: ['r3'] }),
  membro({ usuarioId: 'vaqueiro-de-outro-retiro', perfil: 'vaqueiro', retiros: ['r2'] }),
  membro({ usuarioId: 'vaqueiro-inativo', perfil: 'vaqueiro', retiros: ['r3'], situacao: 'inativo' }),
];

describe('D-955 · ações visíveis por hierarquia', () => {
  it('o dono do cliente vê todas as ações da fazenda', () => {
    expect(ids(acoesDaHierarquia(ACOES, retrato('dono', 'dono_cliente', EQUIPE)))).toEqual(ids(ACOES));
  });

  it('o admin vê todas as ações da fazenda', () => {
    expect(ids(acoesDaHierarquia(ACOES, retrato('dono', 'usuario_fazenda', EQUIPE)))).toEqual(ids(ACOES));
  });

  it('o gerente vê todas as ações da fazenda', () => {
    expect(ids(acoesDaHierarquia(ACOES, retrato('gerente', 'usuario_fazenda', EQUIPE)))).toEqual(ids(ACOES));
  });

  it('o capataz vê as ações dos retiros dele, a dele, sem a de outro retiro nem a de membro inativo', () => {
    expect(ids(acoesDaHierarquia(ACOES, retrato('capataz', 'usuario_fazenda', EQUIPE)))).toEqual(['a3', 'a4']);
  });

  it('o vaqueiro vê só as ações atribuídas a ele', () => {
    expect(ids(acoesDaHierarquia(ACOES, retrato('vaqueiro-do-retiro', 'usuario_fazenda', EQUIPE)))).toEqual(['a4']);
  });

  it('o suplementador vê só as ações atribuídas a ele', () => {
    const equipe = [...EQUIPE, membro({ usuarioId: 'suplementador', perfil: 'suplementador', retiros: ['r1'] })];
    expect(ids(acoesDaHierarquia(ACOES, retrato('suplementador', 'usuario_fazenda', equipe)))).toEqual([]);
    expect(
      ids(
        acoesDaHierarquia([...ACOES, acao('a8', 'suplementador')], retrato('suplementador', 'usuario_fazenda', equipe)),
      ),
    ).toEqual(['a8']);
  });

  it('o leitor vê só as ações atribuídas a ele', () => {
    const equipe = [...EQUIPE, membro({ usuarioId: 'leitura', perfil: 'leitura', retiros: ['r1'] })];
    expect(
      ids(acoesDaHierarquia([...ACOES, acao('a9', 'leitura')], retrato('leitura', 'usuario_fazenda', equipe))),
    ).toEqual(['a9']);
  });

  it('quem não tem vínculo nem linha de equipe cai em leitura e vê só as próprias', () => {
    expect(ids(acoesDaHierarquia(ACOES, retrato('sem-vinculo', null, EQUIPE)))).toEqual(['a7']);
    expect(
      ids(
        acoesDaHierarquia(
          [...ACOES, acao('a10', 'sem-vinculo')],
          retrato('sem-vinculo', 'consultor_responsavel', EQUIPE),
        ),
      ),
    ).toEqual(['a7', 'a10']);
  });

  it('perfil desconhecido na equipe cai em leitura e vê só as próprias', () => {
    const equipe = [...EQUIPE, membro({ usuarioId: 'sem-vinculo', perfil: 'novo_perfil', retiros: ['r1'] })];
    expect(ids(acoesDaHierarquia(ACOES, retrato('sem-vinculo', 'usuario_fazenda', equipe)))).toEqual(['a7']);
  });

  it('o capataz sem retiro vê apenas a própria ação', () => {
    const equipe = [...EQUIPE, membro({ usuarioId: 'capataz-sem-retiro', perfil: 'capataz' })];
    expect(
      ids(
        acoesDaHierarquia(
          [...ACOES, acao('a11', 'capataz-sem-retiro')],
          retrato('capataz-sem-retiro', 'usuario_fazenda', equipe),
        ),
      ),
    ).toEqual(['a11']);
  });
});
