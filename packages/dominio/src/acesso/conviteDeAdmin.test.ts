import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { decidirNovoConvite, PERFIS_CONVIDAVEIS, perfisQueOPapelConvidaNaFazenda } from './convite.ts';
import { podeCriarAdminDaFazenda } from './conviteDeAdmin.ts';
import { conferirPerfilERetiros, podeCriarPessoaSemEmail } from './pessoaSemEmail.ts';

const FAZENDA = 'fazenda-1';
const AGORA = '2026-12-10T12:00:00.000Z';

function pessoa(
  id: string,
  vinculos: UsuarioParaAutorizar['vinculos'],
  equipeMaxima: UsuarioParaAutorizar['equipeMaxima'] = [],
) {
  return { id, vinculos, equipeMaxima };
}

const CONSULTOR = pessoa('bruno', [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }], ['consultor']);
const SECUNDARIO = pessoa('carla', [{ papel: 'consultor_secundario', fazendaId: FAZENDA }], ['consultor']);
const ADMIN = pessoa('admin', [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }]);
const DONO = pessoa('dono', [{ papel: 'dono_cliente', fazendaId: FAZENDA }]);
const DIRETORIA = pessoa('dir', [], ['diretoria']);
const GERENTE = pessoa('ger', [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }]);
const CAPATAZ = pessoa('cap', [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'capataz', retiros: ['r1'] }]);
const OUTRA_CARTEIRA = pessoa('outro', [{ papel: 'consultor_responsavel', fazendaId: 'outra' }], ['consultor']);

const CONVITE_DE_ADMIN = {
  id: 'c1',
  email: 'dono@fazenda.test',
  nome: 'Dono Novo',
  alvo: { tipo: 'fazenda' as const, fazendaId: FAZENDA, perfil: 'admin' as const, retiros: [] },
};

describe('D-1003 · B4 · quem cria o admin (dono) da fazenda', () => {
  it.each([
    ['admin da fazenda', ADMIN],
    ['dono do cliente', DONO],
    ['consultor responsável', CONSULTOR],
    ['diretoria', DIRETORIA],
  ])('%s convida e cria o admin', (...[, autor]) => {
    expect(podeCriarAdminDaFazenda(autor, FAZENDA).ok).toBe(true);
    expect(decidirNovoConvite(CONVITE_DE_ADMIN, { autor, agora: AGORA }).ok).toBe(true);
    expect(podeCriarPessoaSemEmail(autor, FAZENDA, 'admin').ok).toBe(true);
  });

  it.each([
    ['gerente', GERENTE],
    ['capataz', CAPATAZ],
    ['consultor secundário', SECUNDARIO],
    ['consultor de outra carteira', OUTRA_CARTEIRA],
  ])('%s não cria o admin', (...[, autor]) => {
    expect(decidirNovoConvite(CONVITE_DE_ADMIN, { autor, agora: AGORA }).ok).toBe(false);
    expect(podeCriarPessoaSemEmail(autor, FAZENDA, 'admin').ok).toBe(false);
  });

  it('o admin não recebe retiro e a pessoa sem e-mail aceita o perfil admin', () => {
    const comRetiro = { ...CONVITE_DE_ADMIN, alvo: { ...CONVITE_DE_ADMIN.alvo, retiros: ['r1'] } };
    expect(decidirNovoConvite(comRetiro, { autor: CONSULTOR, agora: AGORA })).toEqual({
      ok: false,
      erro: { codigo: 'admin_sem_retiro' },
    });
    expect(conferirPerfilERetiros('admin', []).ok).toBe(true);
  });

  it('B4 · T-406 · só o admin e o dono oferecem o perfil de admin no convite da fazenda', () => {
    expect(perfisQueOPapelConvidaNaFazenda('admin')).toEqual(['admin', ...PERFIS_CONVIDAVEIS]);
    expect(perfisQueOPapelConvidaNaFazenda('dono_cliente')).toEqual(['admin', ...PERFIS_CONVIDAVEIS]);
    for (const papel of ['gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'] as const) {
      expect(perfisQueOPapelConvidaNaFazenda(papel)).toEqual([]);
    }
  });

  it('o consultor continua sem convidar gerente (só o dono e o admin convidam a equipe)', () => {
    const gerente = { ...CONVITE_DE_ADMIN, alvo: { ...CONVITE_DE_ADMIN.alvo, perfil: 'gerente' as const } };
    expect(decidirNovoConvite(gerente, { autor: CONSULTOR, agora: AGORA }).ok).toBe(false);
  });
});
