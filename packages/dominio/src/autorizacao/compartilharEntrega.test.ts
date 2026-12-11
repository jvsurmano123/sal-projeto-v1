import { describe, expect, it } from 'vitest';
import { autorizar, type PerfilDaFazenda, type UsuarioParaAutorizar } from './autorizar.ts';
import type { PapelDaMaxima } from './matrizDePermissoes.ts';

const FAZENDA = { id: 'fazenda-boa-vista' };

function daFazenda(perfil: PerfilDaFazenda): UsuarioParaAutorizar {
  return {
    id: perfil,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA.id, perfil, retiros: [] }],
    equipeMaxima: [],
  };
}

function comPapel(papel: PapelDaMaxima | 'dono_cliente'): UsuarioParaAutorizar {
  return { id: papel, vinculos: [{ papel, fazendaId: FAZENDA.id }], equipeMaxima: [] };
}

const compartilha = (usuario: UsuarioParaAutorizar) => autorizar(usuario, { tipo: 'compartilhar_entrega' }, FAZENDA).ok;

describe('D-949 · D-1009 · quem gera, renova e revoga o link da entrega', () => {
  it('o consultor responsável, o dono, o admin e o gerente compartilham', () => {
    expect(compartilha(comPapel('consultor_responsavel'))).toBe(true);
    expect(compartilha(comPapel('dono_cliente'))).toBe(true);
    expect(compartilha(daFazenda('admin'))).toBe(true);
    expect(compartilha(daFazenda('gerente'))).toBe(true);
  });

  it('ver as entregas não basta: leitura, campo, secundário, gestor e diretoria não compartilham', () => {
    for (const perfil of ['leitura', 'capataz', 'vaqueiro', 'suplementador'] as const) {
      expect(compartilha(daFazenda(perfil))).toBe(false);
    }
    for (const papel of [
      'consultor_secundario',
      'gestor_regiao',
      'diretoria',
      'diretoria_tecnica',
      'suporte',
    ] as const) {
      expect(compartilha(comPapel(papel))).toBe(false);
    }
  });
});
