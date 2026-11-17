import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { set } from 'idb-keyval';
import { createClient } from '@supabase/supabase-js';
import { resetIdbStore } from './setup';
import {
  TIMEOUT_PING_MS,
  TIMEOUT_REDE_MS,
  criarFetchComTimeout,
  fetchComTimeout,
  temInternetDeVerdade,
} from '@/lib/rede';
import { checkConnectivity } from '@/utils/offline';

// O cliente real (src/lib/supabase.ts) é carregado via importActual no último
// teste; aqui só interceptamos o createClient para inspecionar as opções.
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({})),
}));

// =============================================================================
// Utilitários
// =============================================================================

/** fetch que nunca responde: só rejeita (com o motivo) quando o signal aborta. */
function criarFetchPreso() {
  return vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      const sinal = init?.signal;
      if (!sinal) return;
      if (sinal.aborted) {
        reject(sinal.reason);
        return;
      }
      sinal.addEventListener('abort', () => reject(sinal.reason), { once: true });
    });
  });
}

function definirOnLine(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', {
    get: () => valor,
    configurable: true,
  });
}

/** signal que o fetch base recebeu na chamada `n` (0 = primeira). */
function sinalRecebido(mock: ReturnType<typeof vi.fn>, n = 0): AbortSignal {
  const init = mock.mock.calls[n][1] as RequestInit | undefined;
  return init!.signal!;
}

beforeEach(() => {
  resetIdbStore();
  vi.useFakeTimers();
  definirOnLine(true);
  vi.stubEnv('VITE_SUPABASE_URL', 'https://teste.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'chave-anon-teste');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  definirOnLine(true);
});

// =============================================================================
// fetchComTimeout
// =============================================================================

describe('fetchComTimeout', () => {
  it('aborta no timeout com TimeoutError e o fetch base recebe um signal abortado', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);

    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/pastos');
    const verificacao = expect(promessa).rejects.toMatchObject({ name: 'TimeoutError' });

    await vi.advanceTimersByTimeAsync(TIMEOUT_REDE_MS);
    await verificacao;

    expect(TIMEOUT_REDE_MS).toBe(20_000);
    expect(fetchPreso).toHaveBeenCalledTimes(1);
    const sinal = sinalRecebido(fetchPreso);
    expect(sinal.aborted).toBe(true);
    expect((sinal.reason as DOMException).name).toBe('TimeoutError');
  });

  it('não aborta antes do tempo', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);

    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/pastos');
    const verificacao = expect(promessa).rejects.toMatchObject({ name: 'TimeoutError' });

    await vi.advanceTimersByTimeAsync(TIMEOUT_REDE_MS - 1);
    expect(sinalRecebido(fetchPreso).aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(sinalRecebido(fetchPreso).aborted).toBe(true);
    await verificacao;
  });

  it('limpa o timer quando a resposta chega', async () => {
    const fetchBase = vi.fn(async () => new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchBase);

    const resposta = await fetchComTimeout('https://teste.supabase.co/rest/v1/pastos');
    expect(resposta.status).toBe(200);
    expect(vi.getTimerCount()).toBe(0);

    await vi.advanceTimersByTimeAsync(TIMEOUT_REDE_MS * 2);
    expect(sinalRecebido(fetchBase).aborted).toBe(false);
  });

  it('limpa o timer quando o fetch base rejeita', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));

    await expect(fetchComTimeout('https://teste.supabase.co/rest/v1/pastos')).rejects.toThrow(
      'Failed to fetch',
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it('signal: undefined no init (como o postgrest manda) mantém os 20 s', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);

    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/pastos', {
      method: 'GET',
      signal: undefined,
    });
    const verificacao = expect(promessa).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(TIMEOUT_REDE_MS);
    await verificacao;
  });

  it('com signal do chamador o timeout de 20 s não se aplica (60 s sem resposta → não abortou)', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);
    const externo = new AbortController();

    let terminou = false;
    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/rpc/pacote_de_campo', {
      method: 'POST',
      signal: externo.signal,
    }).finally(() => (terminou = true));
    const verificacao = expect(promessa).rejects.toBe('motivo-do-chamador');

    // Nenhum timer nosso foi criado; o signal dele vai direto para o fetch.
    expect(vi.getTimerCount()).toBe(0);
    expect(sinalRecebido(fetchPreso)).toBe(externo.signal);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(terminou).toBe(false);
    expect(sinalRecebido(fetchPreso).aborted).toBe(false);

    // O chamador aborta → rejeita com o motivo dele.
    externo.abort('motivo-do-chamador');
    await verificacao;
  });

  it('abort do chamador rejeita com o motivo dele (Error)', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);
    const externo = new AbortController();
    const motivo = new Error('usuário cancelou');

    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/pastos', {
      signal: externo.signal,
    });
    const verificacao = expect(promessa).rejects.toBe(motivo);

    externo.abort(motivo);
    await verificacao;
    expect(sinalRecebido(fetchPreso).reason).toBe(motivo);
  });

  it('signal do chamador já abortado rejeita na hora', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);
    const externo = new AbortController();
    const motivo = new Error('já cancelado');
    externo.abort(motivo);

    await expect(
      fetchComTimeout('https://teste.supabase.co/rest/v1/pastos', { signal: externo.signal }),
    ).rejects.toBe(motivo);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('Request como input é repassado intacto (body e método preservados, sem timer)', async () => {
    const fetchBase = vi.fn(async (input: RequestInfo | URL) => {
      const req = input as Request;
      return new Response(`${req.method}:${await req.text()}`);
    });
    vi.stubGlobal('fetch', fetchBase);

    const pedido = new Request('https://teste.supabase.co/rest/v1/rpc/x', {
      method: 'POST',
      body: '{"a":1}',
    });
    const resposta = await fetchComTimeout(pedido);

    expect(await resposta.text()).toBe('POST:{"a":1}');
    expect(fetchBase.mock.calls[0][0]).toBe(pedido);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('corpo que trava no meio do download → rejeita no prazo com TimeoutError', async () => {
    let sinalDoStream: AbortSignal | undefined;
    const fetchBase = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      sinalDoStream = init?.signal ?? undefined;
      // Cabeçalhos chegam na hora; o corpo manda um pedaço e nunca termina.
      const corpo = new ReadableStream<Uint8Array>({
        start(controle) {
          controle.enqueue(new TextEncoder().encode('{"parcial":'));
          init?.signal?.addEventListener('abort', () => controle.error(init.signal!.reason));
        },
      });
      return new Response(corpo, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchBase);

    let terminou = false;
    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/pastos').finally(
      () => (terminou = true),
    );
    const verificacao = expect(promessa).rejects.toMatchObject({ name: 'TimeoutError' });

    await vi.advanceTimersByTimeAsync(TIMEOUT_REDE_MS - 1);
    expect(terminou).toBe(false);
    expect(vi.getTimerCount()).toBe(1); // timer não foi limpo nos cabeçalhos

    await vi.advanceTimersByTimeAsync(1);
    await verificacao;
    expect(sinalDoStream?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('corpo travado que ignora o abort também rejeita com TimeoutError', async () => {
    const fetchBase = vi.fn(async () => new Response(new ReadableStream(), { status: 200 }));
    vi.stubGlobal('fetch', fetchBase);

    const promessa = fetchComTimeout('https://teste.supabase.co/rest/v1/pastos');
    const verificacao = expect(promessa).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(TIMEOUT_REDE_MS);
    await verificacao;
  });

  it('204 sem corpo funciona', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204, statusText: 'No Content' })));

    const resposta = await fetchComTimeout('https://teste.supabase.co/rest/v1/pastos', {
      method: 'PATCH',
    });
    expect(resposta.status).toBe(204);
    expect(resposta.statusText).toBe('No Content');
    expect(resposta.body).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('HEAD devolve resposta sem corpo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })));

    const resposta = await fetchComTimeout('https://teste.supabase.co/rest/v1/pastos', {
      method: 'HEAD',
    });
    expect(resposta.status).toBe(200);
    expect(resposta.body).toBeNull();
  });

  it('corpo normal chega intacto (texto) com status, statusText e headers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response('olá, pasto', {
          status: 201,
          statusText: 'Created',
          headers: { 'content-range': '0-9/10', 'x-teste': 'sim' },
        }),
      ),
    );

    const resposta = await fetchComTimeout('https://teste.supabase.co/rest/v1/pastos');
    expect(resposta.status).toBe(201);
    expect(resposta.statusText).toBe('Created');
    expect(resposta.ok).toBe(true);
    expect(resposta.headers.get('content-range')).toBe('0-9/10');
    expect(resposta.headers.get('x-teste')).toBe('sim');
    expect(await resposta.text()).toBe('olá, pasto');
  });

  it('corpo normal chega intacto (JSON), inclusive em erro 4xx', async () => {
    const dados = { code: '42501', message: 'permissão negada', lista: [1, 2, 3] };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify(dados), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    const resposta = await fetchComTimeout('https://teste.supabase.co/rest/v1/pastos');
    expect(resposta.status).toBe(403);
    expect(resposta.ok).toBe(false);
    expect(resposta.headers.get('content-type')).toBe('application/json');
    expect(await resposta.json()).toEqual(dados);
  });

  it('usa o fetchBase informado e o timeout customizado', async () => {
    const fetchPreso = criarFetchPreso();
    const fetchCustom = criarFetchComTimeout(1_000, fetchPreso as unknown as typeof fetch);

    const promessa = fetchCustom('https://teste.supabase.co/x');
    const verificacao = expect(promessa).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(1_000);
    await verificacao;
    expect(fetchPreso).toHaveBeenCalledTimes(1);
  });
});

// =============================================================================
// temInternetDeVerdade
// =============================================================================

describe('temInternetDeVerdade', () => {
  it('navigator.onLine=false → false sem chamar fetch', async () => {
    const fetchBase = vi.fn();
    vi.stubGlobal('fetch', fetchBase);
    definirOnLine(false);

    await expect(temInternetDeVerdade()).resolves.toBe(false);
    expect(fetchBase).not.toHaveBeenCalled();
  });

  it('resposta 200 → true (pinga /auth/v1/health com apikey)', async () => {
    const fetchBase = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchBase);

    await expect(temInternetDeVerdade()).resolves.toBe(true);
    const [url, init] = fetchBase.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/teste\.supabase\.co\/auth\/v1\/health\?_=\d+$/);
    expect(init.headers).toEqual({ apikey: 'chave-anon-teste' });
    expect(init.cache).toBe('no-store');
  });

  it('resposta 4xx → true (o servidor foi alcançado)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
    await expect(temInternetDeVerdade()).resolves.toBe(true);
  });

  it('fetch rejeita → false', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));
    await expect(temInternetDeVerdade()).resolves.toBe(false);
  });

  it('fetch preso → false após 5 s', async () => {
    const fetchPreso = criarFetchPreso();
    vi.stubGlobal('fetch', fetchPreso);

    let resultado: boolean | undefined;
    const promessa = temInternetDeVerdade().then((r) => (resultado = r));

    await vi.advanceTimersByTimeAsync(TIMEOUT_PING_MS - 1);
    expect(resultado).toBeUndefined();

    await vi.advanceTimersByTimeAsync(1);
    await promessa;
    expect(resultado).toBe(false);
    expect(TIMEOUT_PING_MS).toBe(5_000);
  });

  it('chamadas simultâneas fazem um fetch só', async () => {
    let responder!: (r: Response) => void;
    const fetchBase = vi.fn(
      () => new Promise<Response>((resolve) => (responder = resolve)),
    );
    vi.stubGlobal('fetch', fetchBase);

    const a = temInternetDeVerdade();
    const b = temInternetDeVerdade();
    const c = temInternetDeVerdade();
    expect(fetchBase).toHaveBeenCalledTimes(1);

    responder(new Response(null, { status: 200 }));
    await expect(Promise.all([a, b, c])).resolves.toEqual([true, true, true]);

    // Terminado o ping, a próxima chamada pinga de novo.
    const d = temInternetDeVerdade();
    expect(fetchBase).toHaveBeenCalledTimes(2);
    responder(new Response(null, { status: 200 }));
    await expect(d).resolves.toBe(true);
  });

  it('5xx → false', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    await expect(temInternetDeVerdade()).resolves.toBe(false);
  });

  it('sem VITE_SUPABASE_URL → false sem chamar fetch', async () => {
    const fetchBase = vi.fn();
    vi.stubGlobal('fetch', fetchBase);
    vi.stubEnv('VITE_SUPABASE_URL', '');

    await expect(temInternetDeVerdade()).resolves.toBe(false);
    expect(fetchBase).not.toHaveBeenCalled();
  });
});

// =============================================================================
// checkConnectivity
// =============================================================================

describe('checkConnectivity', () => {
  it('storage cheio (set do IndexedDB rejeita) NÃO vira offline', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 200 })));
    vi.mocked(set).mockRejectedValueOnce(
      new DOMException('Armazenamento cheio', 'QuotaExceededError'),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(checkConnectivity()).resolves.toBe(true);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('sem internet de verdade → false e grava o estado', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }));

    await expect(checkConnectivity()).resolves.toBe(false);
    expect(set).toHaveBeenCalledWith(
      'transfer_connectivity_state',
      expect.objectContaining({ isOnline: false }),
    );
  });
});

// =============================================================================
// Cliente Supabase
// =============================================================================

describe('cliente Supabase', () => {
  it('é criado com global.fetch = fetchComTimeout', async () => {
    // O setup.ts mocka '@/lib/supabase'; aqui carregamos o módulo real. As
    // dependências dele (./rede e o createClient mockado acima) vêm do mesmo
    // registro de módulos deste arquivo.
    await vi.importActual<typeof import('@/lib/supabase')>('@/lib/supabase');

    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith(
      'https://teste.supabase.co',
      'chave-anon-teste',
      expect.objectContaining({ global: { fetch: fetchComTimeout } }),
    );
  });
});
