import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { IDS_DO_CAMPO as I, usuarioDoCampo } from '../testes/index.ts';
import { conferirQuemDecideASugestao, conferirQuemSugereACorrecao } from './quemDecideASugestao.ts';

function daMaxima(papel: 'consultor_responsavel' | 'consultor_secundario' | 'gestor_regiao'): UsuarioParaAutorizar {
  return { id: 'maxima', vinculos: [{ papel, fazendaId: I.fazenda }], equipeMaxima: [] };
}

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  vinculos: [{ papel: 'dono_cliente', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

describe('D-337 · D-1029 · quem decide a sugestão de correção', () => {
  it('só o admin e o gerente da fazenda aceitam ou recusam', () => {
    expect(conferirQuemDecideASugestao(usuarioDoCampo('admin'), I.fazenda).ok).toBe(true);
    expect(conferirQuemDecideASugestao(usuarioDoCampo('gerente'), I.fazenda).ok).toBe(true);
  });

  it('consultor, dono, capataz e admin de outra fazenda não decidem', () => {
    for (const usuario of [
      daMaxima('consultor_responsavel'),
      DONO,
      usuarioDoCampo('capataz'),
      usuarioDoCampo('leitura'),
    ]) {
      expect(conferirQuemDecideASugestao(usuario, I.fazenda)).toEqual({
        ok: false,
        erro: { codigo: 'sugestao_so_admin_ou_gerente' },
      });
    }
    expect(conferirQuemDecideASugestao(usuarioDoCampo('admin'), 'outra').ok).toBe(false);
  });

  it('só a equipe Máxima com vínculo na fazenda sugere, descarta ou marca à mão', () => {
    expect(conferirQuemSugereACorrecao(daMaxima('consultor_responsavel'), I.fazenda).ok).toBe(true);
    expect(conferirQuemSugereACorrecao(daMaxima('consultor_secundario'), I.fazenda).ok).toBe(true);
    expect(conferirQuemSugereACorrecao(daMaxima('gestor_regiao'), I.fazenda).ok).toBe(true);
    expect(conferirQuemSugereACorrecao(usuarioDoCampo('admin'), I.fazenda)).toEqual({
      ok: false,
      erro: { codigo: 'sugestao_so_pela_equipe_maxima' },
    });
    expect(conferirQuemSugereACorrecao(daMaxima('consultor_responsavel'), 'outra').ok).toBe(false);
  });
});
