import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarAutenticadorSupabase } from './autenticadorSupabase.ts';
import { criarClienteSupabase } from './clienteSupabase.ts';
import { pessoaDaSessaoGuardada } from './sessaoGuardada.ts';

const CHAVE = 'sb-projeto-auth-token';
const HORA = 3600;
const SEGUNDO = 1000;

type Resposta = () => Promise<Response>;

function sessaoDe(id: string, validaPorSegundos = HORA, renovacao = `renovacao-${id}`) {
  const agora = Math.floor((performance.timeOrigin + performance.now()) / SEGUNDO);
  return {
    access_token: `${id}.b.c`,
    refresh_token: renovacao,
    token_type: 'bearer',
    expires_in: HORA,
    expires_at: agora + validaPorSegundos,
    user: { id, aud: 'authenticated', email: `${id}@exemplo.test` },
  };
}

function responder(corpo: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(corpo), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function depoisDe(segundos: number, corpo: unknown, status = 200): Resposta {
  return () =>
    new Promise((resolver) => {
      setTimeout(() => {
        resolver(responder(corpo, status));
      }, segundos * SEGUNDO);
    });
}

function abrir(rotas: Readonly<Record<string, Resposta>>) {
  const pedidos: string[] = [];
  const buscar = vi.fn((pedido: string | URL | Request) => {
    const endereco = pedido instanceof Request ? pedido.url : pedido.toString();
    pedidos.push(endereco);
    const rota = Object.keys(rotas).find((trecho) => endereco.includes(trecho));
    return rotas[rota ?? '']?.() ?? Promise.resolve(responder([]));
  });
  vi.stubGlobal('fetch', buscar);
  const cliente = criarClienteSupabase({ url: 'https://projeto.supabase.co', chavePublica: 'chave-publica-de-teste' });
  return { pedidos, cliente, autenticador: criarAutenticadorSupabase(cliente, localStorage) };
}

const passar = (segundos: number) => vi.advanceTimersByTimeAsync(segundos * SEGUNDO);

async function trocarDeConta({ autenticador }: ReturnType<typeof abrir>) {
  const saida = autenticador.sair();
  await passar(3);
  await saida;
  expect(pessoaDaSessaoGuardada(localStorage)).toBeNull();
  expect((await autenticador.entrarComEmail('segunda@exemplo.test', 'senha')).ok).toBe(true);
}

const ENTRAR = { 'grant_type=password': () => Promise.resolve(responder(sessaoDe('segunda'))) };
const semRede = () => Promise.reject(new TypeError('Failed to fetch'));

function comPrimeiraConta(validaPorSegundos: number) {
  localStorage.setItem(CHAVE, JSON.stringify(sessaoDe('primeira', validaPorSegundos)));
  localStorage.setItem('central:sessao-aberta', 'primeira');
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SAA-263 · respostas demoradas do acesso', () => {
  it.each<[string, number, Record<string, Resposta>]>([
    ['encerramento que responde depois de 4 s', HORA, { '/logout': depoisDe(4, null, 204) }],
    [
      'renovação de 4,5 s com encerramento que falha',
      -HORA,
      { refresh_token: depoisDe(4.5, sessaoDe('primeira', HORA, 'nova')), '/logout': depoisDe(0, {}, 500) },
    ],
    [
      'renovação de 4,5 s com encerramento aceito',
      -HORA,
      { refresh_token: depoisDe(4.5, sessaoDe('primeira', HORA, 'nova')), '/logout': depoisDe(0, null, 204) },
    ],
    [
      'renovação recusada depois de 4,5 s',
      -HORA,
      { refresh_token: depoisDe(4.5, { code: 'refresh_token_not_found', message: 'x' }, 400) },
    ],
  ])('%s', async (_, validade, rotas) => {
    comPrimeiraConta(validade);
    const aberto = abrir({ ...rotas, ...ENTRAR });
    await passar(0.1);
    expect(aberto.pedidos.some((pedido) => pedido.includes('refresh_token'))).toBe(validade < 0);
    const terminou = vi.fn();
    aberto.autenticador.observarFimDaSessao(terminou);
    await trocarDeConta(aberto);
    await passar(10);
    expect(pessoaDaSessaoGuardada(localStorage)).toBe('segunda');
    expect(await aberto.autenticador.lerSessao()).toEqual({ tipo: 'ativa', sessao: { usuarioId: 'segunda' } });
    expect(terminou).not.toHaveBeenCalled();
  });

  it('rede que volta depois, com o aplicativo reaberto', async () => {
    comPrimeiraConta(-HORA);
    let renovar: Resposta = semRede;
    const aberto = abrir({ refresh_token: () => renovar(), '/logout': semRede, ...ENTRAR });
    await passar(0.1);
    await trocarDeConta(aberto);
    renovar = depoisDe(0, sessaoDe('primeira', HORA, 'nova'));
    await passar(30);
    expect(pessoaDaSessaoGuardada(localStorage)).toBe('segunda');
    const reaberto = abrir({ refresh_token: () => renovar(), ...ENTRAR });
    expect(await reaberto.autenticador.lerSessao()).toEqual({ tipo: 'ativa', sessao: { usuarioId: 'segunda' } });
  });

  it('sair com a conta vencida encerra no servidor', async () => {
    comPrimeiraConta(-HORA);
    const renovada = depoisDe(0, sessaoDe('primeira', HORA, 'nova'));
    const { autenticador, pedidos } = abrir({ refresh_token: renovada, '/logout': depoisDe(0, null, 204) });
    const saida = autenticador.sair();
    await passar(1);
    await saida;
    expect(pedidos.filter((pedido) => pedido.includes('/logout'))).toHaveLength(1);
    expect(pessoaDaSessaoGuardada(localStorage)).toBeNull();
  });
});

describe('SAA-263 · a conta aberta renova e vence como antes', () => {
  it('a renovação aceita fica guardada', async () => {
    comPrimeiraConta(-HORA);
    const { autenticador } = abrir({ refresh_token: depoisDe(0, sessaoDe('primeira', HORA, 'nova')) });
    await passar(1);
    expect(await autenticador.lerSessao()).toMatchObject({ tipo: 'ativa' });
    expect(localStorage.getItem(CHAVE)).toContain('"refresh_token":"nova"');
  });

  it('a renovação recusada encerra a conta neste aparelho e avisa', async () => {
    comPrimeiraConta(-HORA);
    const recusa = depoisDe(1, { code: 'refresh_token_not_found', message: 'x' }, 400);
    const { autenticador } = abrir({ refresh_token: recusa });
    const terminou = vi.fn();
    autenticador.observarFimDaSessao(terminou);
    await passar(2);
    expect(pessoaDaSessaoGuardada(localStorage)).toBeNull();
    expect(terminou).toHaveBeenCalled();
  });
});
