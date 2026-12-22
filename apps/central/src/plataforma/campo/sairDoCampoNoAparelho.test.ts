import 'fake-indexeddb/auto';
import type { PerfilDoCampo } from '@central/aplicacao';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarClienteSupabase } from '../supabase/clienteSupabase.ts';
import { abrirBancoDoAparelho } from './bancoDoAparelho.ts';
import { comporCampoNoAparelho, sairDoCampoNoAparelho } from './composicaoDoCampo.ts';

const CHAVE_DA_SESSAO = 'sb-projeto-auth-token';
const PESSOA = 'usuario-do-campo';
const FAZENDA = 'fazenda-1';
const PRAZO_DO_PERFIL_EM_MS = 5000;
const banco = abrirBancoDoAparelho();

function guardarSessao(usuarioId = PESSOA) {
  localStorage.setItem(
    CHAVE_DA_SESSAO,
    JSON.stringify({
      access_token: 'a.b.c',
      refresh_token: 'renovacao',
      token_type: 'bearer',
      expires_at: 4_102_444_800,
      user: { id: usuarioId },
    }),
  );
}

const PERFIL: PerfilDoCampo = {
  usuarioId: PESSOA,
  email: 'pessoa@fazenda.test',
  usuario: { id: PESSOA, vinculos: [], equipeMaxima: [] },
  fazendas: [{ id: FAZENDA, nome: 'Fazenda Exemplo' }],
  guardadoEm: '2026-12-03T10:00:00.000Z',
};

function campoSemRede(sinal: 'sem_sinal' | 'sem_rota') {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(sinal === 'sem_rota');
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
  );
  const cliente = criarClienteSupabase({ url: 'https://projeto.supabase.co', chavePublica: 'chave-de-teste' });
  return { cliente, campo: comporCampoNoAparelho(cliente, window) };
}

async function abrirNoPrazo(campo: ReturnType<typeof campoSemRede>['campo']) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const abertura = campo.abrirCampo();
  await vi.advanceTimersByTimeAsync(PRAZO_DO_PERFIL_EM_MS);
  vi.useRealTimers();
  return abertura;
}

beforeEach(async () => {
  localStorage.clear();
  await Promise.all([banco.perfis.clear(), banco.audios.clear(), banco.fotos.clear(), banco.fila.clear()]);
  await banco.perfis.put(PERFIL);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('D5 · D-956 · sair pelo campo esquece o aviso do aparelho', () => {
  it('apaga a inscrição do push antes de encerrar a sessão', async () => {
    const ordem: string[] = [];
    const sessao = {
      signOut: vi.fn(() => {
        ordem.push('saiu');
        return Promise.resolve({ error: null });
      }),
    };
    const esquecer = vi.fn(() => {
      ordem.push('esqueceu');
      return Promise.resolve();
    });

    await sairDoCampoNoAparelho(sessao, localStorage, esquecer)();

    expect(ordem).toEqual(['esqueceu', 'saiu']);
    expect(sessao.signOut).toHaveBeenCalledOnce();
  });

  it('a falha ao esquecer não segura a saída, e a sessão some deste aparelho', async () => {
    guardarSessao();
    const sessao = {
      signOut: () => Promise.resolve({ error: new AuthRetryableFetchError('sem sinal', 0) }),
    };

    await sairDoCampoNoAparelho(sessao, localStorage, () => Promise.reject(new Error('sem sinal')))();

    expect(localStorage.getItem(CHAVE_DA_SESSAO)).toBeNull();
  });
});

describe.each([
  ['aparelho sem sinal', 'sem_sinal'],
  ['internet ligada sem rota', 'sem_rota'],
] as const)('SAA-263 · %s', (_, sinal) => {
  it('sair encerra a sessão neste aparelho, guarda a fila e as fotos, e o campo pede para entrar', async () => {
    guardarSessao();
    await banco.table('fila').put({ id: 'lancamento-1', fazendaId: FAZENDA, ordem: 1 });
    await banco.table('fotos').put({ id: 'foto-1', fazendaId: FAZENDA, eventoId: 'lancamento-1' });
    const { cliente, campo } = campoSemRede(sinal);

    await campo.sairDoCampo();

    expect(localStorage.getItem(CHAVE_DA_SESSAO)).toBeNull();
    expect((await cliente.auth.getSession()).data.session).toBeNull();
    expect(await banco.fila.toCollection().primaryKeys()).toEqual(['lancamento-1']);
    expect(await banco.fotos.toCollection().primaryKeys()).toEqual(['foto-1']);
    expect(await campo.abrirCampo()).toEqual({ tipo: 'sem_sessao' });
  });

  it('o campo abre com o perfil guardado da pessoa da sessão', async () => {
    guardarSessao();
    expect(await abrirNoPrazo(campoSemRede(sinal).campo)).toMatchObject({ tipo: 'pronto', origem: 'aparelho' });
  });

  it('o perfil guardado de outra pessoa não abre', async () => {
    guardarSessao('outra-pessoa');
    expect(await abrirNoPrazo(campoSemRede(sinal).campo)).toEqual({ tipo: 'sem_internet_e_sem_perfil' });
    expect(await banco.perfis.count()).toBe(1);
  });

  it('sem sessão neste aparelho, o perfil guardado não abre', async () => {
    expect(await abrirNoPrazo(campoSemRede(sinal).campo)).toEqual({ tipo: 'sem_sessao' });
  });
});

describe('SAA-263 · sessão encerrada em outro aparelho', () => {
  it('sem sinal o campo abre com o perfil guardado, e com sinal pede para entrar', async () => {
    guardarSessao();
    await abrirNoPrazo(campoSemRede('sem_sinal').campo);
    localStorage.removeItem(CHAVE_DA_SESSAO);

    expect(await campoSemRede('sem_sinal').campo.abrirCampo()).toMatchObject({ tipo: 'pronto', origem: 'aparelho' });
    expect(await campoSemRede('sem_rota').campo.abrirCampo()).toEqual({ tipo: 'sem_sessao' });
  });

  it('depois de sair neste aparelho, o campo pede para entrar mesmo sem sinal', async () => {
    guardarSessao();
    const { campo } = campoSemRede('sem_sinal');
    await abrirNoPrazo(campo);
    await campo.sairDoCampo();
    await banco.perfis.put(PERFIL);

    expect(await campo.abrirCampo()).toEqual({ tipo: 'sem_sessao' });
  });
});

describe('SAA-263 · sessão vencida e rede que não responde', () => {
  it('o campo espera o prazo e abre com o perfil guardado', async () => {
    guardarSessao();
    const { cliente, campo } = campoSemRede('sem_rota');
    vi.spyOn(cliente.auth, 'getSession').mockReturnValue(new Promise(() => undefined));
    expect(await abrirNoPrazo(campo)).toMatchObject({ tipo: 'pronto', origem: 'aparelho' });
  });
});
