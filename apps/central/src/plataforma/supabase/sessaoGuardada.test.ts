import type { PerfilDoCampo } from '@central/aplicacao';
import { criarGuardaDoPerfilEmMemoria } from '@central/aplicacao/testes';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarCampoGuardadoDaSessao } from '../campo/campoGuardadoDaSessao.ts';
import { sairDoCampoNoAparelho } from '../campo/composicaoDoCampo.ts';
import { CHAVE_DA_SESSAO_ABERTA, criarAutenticadorSupabase } from './autenticadorSupabase.ts';
import { criarClienteSupabase } from './clienteSupabase.ts';
import { pessoaDaSessaoGuardada } from './sessaoGuardada.ts';

const CHAVE_DA_SESSAO = 'sb-projeto-auth-token';
const CHAVE_DO_CAMPO = 'central:campo:aparelho';
const PESSOA = 'usuario-do-campo';
const HORA_EM_SEGUNDOS = 3600;

function guardarSessao(validaPorSegundos: number) {
  const agora = Math.floor((performance.timeOrigin + performance.now()) / 1000);
  localStorage.setItem(
    CHAVE_DA_SESSAO,
    JSON.stringify({
      access_token: 'a.b.c',
      refresh_token: 'renovacao',
      token_type: 'bearer',
      expires_in: HORA_EM_SEGUNDOS,
      expires_at: agora + validaPorSegundos,
      user: { id: PESSOA },
    }),
  );
  localStorage.setItem(CHAVE_DA_SESSAO_ABERTA, PESSOA);
  localStorage.setItem(CHAVE_DO_CAMPO, 'aparelho-1');
}

function clienteCom(responder: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(responder));
  return criarClienteSupabase({ url: 'https://projeto.supabase.co', chavePublica: 'chave-publica-de-teste' });
}

const semRede = () => Promise.reject(new TypeError('Failed to fetch'));
const semResposta = () => new Promise<never>(() => undefined);

function sessaoNoAparelho() {
  return [localStorage.getItem(CHAVE_DA_SESSAO), localStorage.getItem(CHAVE_DA_SESSAO_ABERTA)];
}

const SAIDAS = {
  campo: (cliente: ReturnType<typeof clienteCom>) =>
    sairDoCampoNoAparelho(cliente.auth, localStorage, () => Promise.resolve())(),
  central: (cliente: ReturnType<typeof clienteCom>) => criarAutenticadorSupabase(cliente, localStorage).sair(),
} as const;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each(['campo', 'central'] as const)('SAA-263 · sair pela porta "%s"', (porta) => {
  it('sair sem internet encerra a sessão neste aparelho e guarda o resto', async () => {
    guardarSessao(HORA_EM_SEGUNDOS);
    await SAIDAS[porta](clienteCom(semRede));
    expect(sessaoNoAparelho()).toEqual([null, null]);
    expect(localStorage.getItem(CHAVE_DO_CAMPO)).toBe('aparelho-1');
  });

  it.each([
    ['sessão válida', HORA_EM_SEGUNDOS],
    ['sessão vencida', -HORA_EM_SEGUNDOS],
  ])('sair com rede que não responde encerra a sessão no prazo: %s', async (_, validade) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    guardarSessao(validade);
    const saida = SAIDAS[porta](clienteCom(semResposta));
    await vi.advanceTimersByTimeAsync(3000);
    await saida;
    expect(sessaoNoAparelho()).toEqual([null, null]);
  });

  it('quem entra depois da saída continua com a própria sessão', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let responder: (resposta: Response) => void = () => undefined;
    const demorada = () =>
      new Promise<Response>((resolver) => {
        responder = resolver;
      });
    guardarSessao(HORA_EM_SEGUNDOS);
    const saida = SAIDAS[porta](clienteCom(demorada));
    await vi.advanceTimersByTimeAsync(3000);
    await saida;
    guardarSessao(HORA_EM_SEGUNDOS);
    responder(new Response('{}', { status: 500 }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(pessoaDaSessaoGuardada(localStorage)).toBe(PESSOA);
  });

  it('sair encerra só a sessão deste aparelho', async () => {
    guardarSessao(HORA_EM_SEGUNDOS);
    const pedidos: string[] = [];
    const cliente = clienteCom(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.mocked(fetch).mockImplementation((pedido) => {
      pedidos.push(pedido instanceof Request ? pedido.url : pedido.toString());
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    await SAIDAS[porta](cliente);
    expect(pedidos).toEqual(['https://projeto.supabase.co/auth/v1/logout?scope=local']);
  });

  it('sair com internet encerra a sessão no servidor e neste aparelho', async () => {
    guardarSessao(HORA_EM_SEGUNDOS);
    await SAIDAS[porta](clienteCom(() => Promise.resolve(new Response(null, { status: 204 }))));
    expect(fetch).toHaveBeenCalledOnce();
    expect(sessaoNoAparelho()).toEqual([null, null]);
  });
});

describe('SAA-263 · sessão vencida sem internet', () => {
  it('a leitura diz que falta conexão e mantém a sessão para renovar depois', async () => {
    guardarSessao(-HORA_EM_SEGUNDOS);
    const cliente = clienteCom(semRede);
    vi.spyOn(cliente.auth, 'getSession').mockResolvedValue({
      data: { session: null },
      error: new AuthRetryableFetchError('Failed to fetch', 0),
    });
    expect(await criarAutenticadorSupabase(cliente, localStorage).lerSessao()).toEqual({ tipo: 'sem_conexao' });
    expect(localStorage.getItem(CHAVE_DA_SESSAO_ABERTA)).toBe(PESSOA);
  });

  it('sessão que o servidor recusou renovar continua avisada como vencida', async () => {
    localStorage.setItem(CHAVE_DA_SESSAO_ABERTA, PESSOA);
    const autenticador = criarAutenticadorSupabase(clienteCom(semRede), localStorage);
    expect(await autenticador.lerSessao()).toEqual({ tipo: 'expirada' });
    expect(await autenticador.lerSessao()).toEqual({ tipo: 'sem_sessao' });
  });
});

function perfilDe(usuarioId: string): PerfilDoCampo {
  return {
    usuarioId,
    email: 'pessoa@fazenda.test',
    usuario: { id: usuarioId, vinculos: [], equipeMaxima: [] },
    fazendas: [],
    guardadoEm: '2026-12-03T10:00:00.000Z',
  };
}

describe('SAA-263 · campo guardado para a pessoa da sessão', () => {
  it.each([
    ['da mesma pessoa', PESSOA, true],
    ['de outra pessoa', 'outra-pessoa', false],
  ])('perfil %s, mesmo com a sessão vencida', async (_, usuarioId, esperado) => {
    guardarSessao(-HORA_EM_SEGUNDOS);
    const guarda = criarGuardaDoPerfilEmMemoria(perfilDe(usuarioId));
    expect(await criarCampoGuardadoDaSessao(localStorage, guarda)()).toBe(esperado);
  });

  it('sem sessão neste aparelho, não há campo para abrir', async () => {
    const guarda = criarGuardaDoPerfilEmMemoria(perfilDe(PESSOA));
    expect(await criarCampoGuardadoDaSessao(localStorage, guarda)()).toBe(false);
  });

  it.each(['não é json', 'null', '{"user":{}}', '{"user":null}'])('sessão estragada não vale: %s', (texto) => {
    localStorage.setItem(CHAVE_DA_SESSAO, texto);
    expect(pessoaDaSessaoGuardada(localStorage)).toBeNull();
  });
});
