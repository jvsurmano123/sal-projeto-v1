import { describe, expect, it } from 'vitest';
import { permissoesDoDono, permissoesEfetivas, type ExcecaoDePermissao } from '../gestao/equipe.ts';
import { excecoesParaAutorizar } from '../gestao/excecoesParaAutorizar.ts';
import { areaDaFazendaLiberada, podeAbrirArea, podeAbrirAreaDaFazenda } from './areasDaCentral.ts';
import { autorizar, type PerfilDaFazenda, type UsuarioParaAutorizar } from './autorizar.ts';

describe('D-050 · D-046 · inventário 1.2 · áreas da Máxima por papel', () => {
  it('o consultor só abre a rotina', () => {
    expect(podeAbrirArea(['consultor'], 'rotina')).toBe(true);
    expect(podeAbrirArea(['consultor'], 'gestao')).toBe(false);
    expect(podeAbrirArea(['consultor'], 'padroes')).toBe(false);
  });

  it('o gestor soma a gestão e não abre a diretoria', () => {
    expect(podeAbrirArea(['gestor'], 'gestao')).toBe(true);
    expect(podeAbrirArea(['gestor'], 'diretoria')).toBe(false);
  });

  it('a diretoria soma a margem e o custo de IA e não mantém os padrões', () => {
    expect(podeAbrirArea(['diretoria'], 'diretoria')).toBe(true);
    expect(podeAbrirArea(['diretoria'], 'padroes')).toBe(false);
  });

  it('a diretoria técnica mantém os padrões', () => {
    expect(podeAbrirArea(['diretoria_tecnica'], 'padroes')).toBe(true);
  });

  it('D-999 · só o papel suporte abre a fila do suporte, e o suporte não abre a rotina', () => {
    expect(podeAbrirArea(['suporte'], 'suporte')).toBe(true);
    expect(podeAbrirArea(['suporte'], 'rotina')).toBe(false);
    expect(podeAbrirArea(['diretoria', 'diretoria_tecnica', 'gestor', 'consultor'], 'suporte')).toBe(false);
  });

  it('quem tem dois papéis soma as áreas e quem não tem papel não abre nenhuma', () => {
    expect(podeAbrirArea(['consultor', 'diretoria_tecnica'], 'padroes')).toBe(true);
    expect(podeAbrirArea([], 'rotina')).toBe(false);
  });
});

describe('D-054 · D-058 · áreas da fazenda por perfil', () => {
  it('dono e admin abrem tudo', () => {
    expect(podeAbrirAreaDaFazenda('dono_cliente', 'equipe')).toBe(true);
  });

  it('o gerente vê valores, mas não mexe na equipe', () => {
    expect(podeAbrirAreaDaFazenda('gerente', 'valores')).toBe(true);
    expect(podeAbrirAreaDaFazenda('gerente', 'equipe')).toBe(false);
  });

  it('só leitura vê o painel sem valores e o campo não vê o painel', () => {
    expect(podeAbrirAreaDaFazenda('leitura', 'painel')).toBe(true);
    expect(podeAbrirAreaDaFazenda('leitura', 'valores')).toBe(false);
    expect(podeAbrirAreaDaFazenda('capataz', 'painel')).toBe(false);
    expect(podeAbrirAreaDaFazenda('vaqueiro', 'campo')).toBe(true);
  });
});

describe('D-1043 · a área de aprovações abre pela mesma regra do autorizar', () => {
  const PERFIS: ReadonlyArray<PerfilDaFazenda> = [
    'admin',
    'gerente',
    'capataz',
    'vaqueiro',
    'suplementador',
    'leitura',
  ];
  const EXCECOES: ReadonlyArray<ReadonlyArray<ExcecaoDePermissao>> = [
    [],
    [{ permissao: 'aprovar', estado: 'liga' }],
    [{ permissao: 'aprovar', estado: 'desliga' }],
  ];
  const CASOS = PERFIS.flatMap((perfil) =>
    EXCECOES.flatMap((excecoes) => [false, true].map((dono) => ({ perfil, excecoes, dono }))),
  );

  it.each(CASOS)('$perfil $excecoes dono=$dono', ({ perfil, excecoes, dono }) => {
    const naFazenda = {
      papel: 'usuario_fazenda' as const,
      fazendaId: 'f1',
      perfil,
      retiros: [],
      excecoes: excecoesParaAutorizar(excecoes),
    };
    const usuario: UsuarioParaAutorizar = {
      id: 'pessoa',
      equipeMaxima: [],
      vinculos: dono ? [naFazenda, { papel: 'dono_cliente', fazendaId: 'f1' }] : [naFazenda],
    };
    const pessoa = dono
      ? { papel: 'dono_cliente' as const, permissoes: permissoesDoDono(excecoes) }
      : { papel: perfil, permissoes: permissoesEfetivas(perfil, excecoes) };
    expect(areaDaFazendaLiberada(pessoa, 'aprovacoes')).toBe(autorizar(usuario, { tipo: 'aprovar' }, { id: 'f1' }).ok);
  });

  it('o capataz com aprovar ligado abre a área; sem a exceção, não', () => {
    const ligado = permissoesEfetivas('capataz', [{ permissao: 'aprovar', estado: 'liga' }]);
    expect(areaDaFazendaLiberada({ papel: 'capataz', permissoes: ligado }, 'aprovacoes')).toBe(true);
    expect(
      areaDaFazendaLiberada({ papel: 'capataz', permissoes: permissoesEfetivas('capataz', []) }, 'aprovacoes'),
    ).toBe(false);
  });
});
