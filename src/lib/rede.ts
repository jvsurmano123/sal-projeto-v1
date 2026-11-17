/**
 * Rede — fetch com timeout e teste de internet "de verdade".
 *
 * No pasto o sinal oscila: uma requisição pode ficar presa para sempre e
 * travar as filas de envio. Por isso:
 *
 * - `fetchComTimeout` aborta a requisição depois de `TIMEOUT_REDE_MS` (20 s),
 *   contando até o fim do download do corpo (não só até os cabeçalhos).
 *   É o `global.fetch` do cliente Supabase (ver `src/lib/supabase.ts`).
 *
 *   REGRA DO SIGNAL DO CHAMADOR: se quem chama passar um `signal` (no `init`
 *   ou num `Request`), os 20 s NÃO se aplicam — o tempo é de quem chamou, e o
 *   `signal` dele vai direto para o `fetch` (abortar rejeita com o motivo dele).
 *   Ex.: a RPC `pacote_de_campo` usa `.abortSignal(AbortSignal.timeout(90_000))`
 *   do PostgREST para conseguir terminar no 3G. Sem `signal` do chamador → 20 s.
 *   Por padrão nem auth-js, nem postgrest-js, nem storage-js, nem functions-js
 *   passam `signal` (só quando o código do app pede: `.abortSignal()`,
 *   `{ signal }`, `timeout` do `invoke`/`db.timeout`), então os 20 s valem para
 *   todo o resto. Atenção: todo `Request` nativo tem `signal`, então passar um
 *   `Request` como input também entrega o tempo a quem chamou.
 * - `temInternetDeVerdade()` pinga o Supabase (`/auth/v1/health`) com timeout
 *   curto. `navigator.onLine` só diz se há uma interface de rede ligada, não
 *   se a internet responde (wi-fi da sede sem saída, 4G sem dados etc.).
 *
 * Este arquivo NÃO importa `./supabase` (que importa este), para não criar
 * import circular: lê a URL e a chave direto do `import.meta.env`.
 */

/** Tempo máximo de uma requisição ao Supabase. */
export const TIMEOUT_REDE_MS = 20_000;

/** Tempo máximo do ping de conectividade. */
export const TIMEOUT_PING_MS = 5_000;

/** Motivo usado ao abortar por tempo esgotado (vira a rejeição do fetch). */
function erroDeTimeout(ms: number): DOMException {
  return new DOMException(`A requisição passou de ${ms} ms sem resposta.`, 'TimeoutError');
}

/** Status cujo `Response` não pode ter corpo (o construtor lança TypeError). */
const STATUS_SEM_CORPO = new Set([101, 204, 205, 304]);

/**
 * Cria um `fetch` que aborta sozinho depois de `timeoutMs`, a menos que quem
 * chamou passe o próprio `signal` (aí o tempo é dele; ver regra no topo).
 *
 * Sem `signal` do chamador, o prazo cobre cabeçalhos E corpo: o corpo é lido
 * inteiro (`arrayBuffer`) dentro do mesmo prazo e devolvido num `Response`
 * novo (mesmos status, statusText e headers; `url`/`redirected` se perdem).
 *
 * O `fetch` base é resolvido na hora da chamada (`globalThis.fetch`), para
 * funcionar com mocks nos testes.
 */
export function criarFetchComTimeout(
  timeoutMs: number = TIMEOUT_REDE_MS,
  fetchBase?: typeof fetch,
): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const executar = fetchBase ?? globalThis.fetch;

    // `Request` pode não existir em ambientes antigos. O postgrest passa
    // `signal: undefined` quando não há `.abortSignal()`: isso NÃO conta.
    const ehRequest = typeof Request !== 'undefined' && input instanceof Request;
    const sinalDoChamador = init?.signal ?? (ehRequest ? (input as Request).signal : undefined);
    if (sinalDoChamador) {
      // O tempo é de quem chamou: repassa tudo como veio, sem timeout nosso.
      return executar(input, init);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(erroDeTimeout(timeoutMs)), timeoutMs);
    // Rejeita assim que o controller abortar, mesmo que o fetch base (ou o
    // stream do corpo) não reaja ao signal.
    const abortado = new Promise<never>((_resolve, reject) => {
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason), {
        once: true,
      });
    });
    abortado.catch(() => {});

    try {
      // Aqui o input nunca é `Request` (todo `Request` tem `signal` e caiu no
      // caso acima), então trocar o `signal` não mexe em body de ninguém.
      const pedido = executar(input, { ...init, signal: controller.signal });
      pedido.catch(() => {}); // se o timeout vencer a corrida, a rejeição tardia não fica solta
      const resposta = await Promise.race([pedido, abortado]);

      // Respostas que não dá para remontar (opaca, status fora de 200–599):
      // devolve como veio — não há corpo legível mesmo.
      const opaca = resposta.type === 'opaque' || resposta.type === 'opaqueredirect';
      if (opaca || resposta.status < 200 || resposta.status > 599) return resposta;

      const opcoes: ResponseInit = {
        status: resposta.status,
        statusText: resposta.statusText,
        headers: resposta.headers,
      };
      const metodo = (init?.method ?? 'GET').toUpperCase();
      if (metodo === 'HEAD' || STATUS_SEM_CORPO.has(resposta.status)) {
        resposta.body?.cancel().catch(() => {});
        return new Response(null, opcoes);
      }

      // O timer continua valendo durante o download: um corpo que trava no
      // meio (sinal caindo) também estoura em `timeoutMs`.
      const corpo = await Promise.race([resposta.arrayBuffer(), abortado]);
      return new Response(corpo, opcoes);
    } catch (erro) {
      // Se fomos nós que abortamos, o motivo é sempre o `TimeoutError`.
      if (controller.signal.aborted) throw controller.signal.reason;
      throw erro;
    } finally {
      clearTimeout(timer);
    }
  };
}

/** `fetch` padrão do app para o Supabase: 20 s de limite. */
export const fetchComTimeout: typeof fetch = criarFetchComTimeout(TIMEOUT_REDE_MS);

export interface OpcoesPing {
  /** Tempo máximo do ping. Padrão: `TIMEOUT_PING_MS`. */
  timeoutMs?: number;
}

let pingEmAndamento: Promise<boolean> | null = null;

async function pingarSupabase(timeoutMs: number): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url) return false;

  try {
    // `?_=` evita que algum cache (HTTP ou service worker) responda no lugar
    // do servidor e finja que há internet.
    const resposta = await criarFetchComTimeout(timeoutMs)(
      `${url.replace(/\/$/, '')}/auth/v1/health?_=${Date.now()}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: chave ? { apikey: chave } : undefined,
      },
    );
    // O corpo não interessa: libera a conexão sem esperar ele chegar.
    resposta.body?.cancel().catch(() => {});
    // Qualquer resposta 2xx/4xx prova que o Supabase foi alcançado.
    // 5xx: o servidor respondeu, mas não dá para trabalhar com ele agora.
    return resposta.status > 0 && resposta.status < 500;
  } catch {
    return false;
  }
}

/**
 * Diz se a internet responde de verdade (pinga o Supabase).
 *
 * - `navigator.onLine === false` → `false` na hora, sem tentar a rede.
 * - Chamadas simultâneas compartilham o mesmo ping.
 * - Nunca rejeita.
 */
export function temInternetDeVerdade(opcoes: OpcoesPing = {}): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.resolve(false);
  }
  if (pingEmAndamento) return pingEmAndamento;

  pingEmAndamento = pingarSupabase(opcoes.timeoutMs ?? TIMEOUT_PING_MS).finally(() => {
    pingEmAndamento = null;
  });
  return pingEmAndamento;
}
