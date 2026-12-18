import { z } from 'zod';

const STATUS_OK = 200;
const STATUS_ACEITO = 202;
const STATUS_PEDIDO_INVALIDO = 400;
const STATUS_METODO_NAO_PERMITIDO = 405;
const STATUS_TIPO_NAO_SUPORTADO = 415;
const ERRO_DE_LEITURA = -32700;
const ERRO_DE_PEDIDO = -32600;
const TAMANHO_MAXIMO_DO_LOTE = 50;

const esquemaDaMensagem = z.looseObject({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string().optional(),
});

const esquemaDoLote = z.union([esquemaDaMensagem, z.array(esquemaDaMensagem).min(1).max(TAMANHO_MAXIMO_DO_LOTE)]);

type Mensagem = z.infer<typeof esquemaDaMensagem>;
type Identificador = string | number;

function erroJsonRpc(status: number, codigo: number, mensagem: string): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: codigo, message: mensagem } }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function idDoPedido(mensagem: Mensagem): Identificador | undefined {
  return mensagem.method !== undefined && mensagem.id !== undefined ? mensagem.id : undefined;
}

function idDaResposta(mensagem: unknown): Identificador | undefined {
  if (typeof mensagem !== 'object' || mensagem === null || !('id' in mensagem)) return undefined;
  const id: unknown = mensagem.id;
  return typeof id === 'string' || typeof id === 'number' ? id : undefined;
}

async function lerCorpo(requisicao: Request): Promise<unknown> {
  try {
    return await requisicao.json();
  } catch {
    return undefined;
  }
}

async function lerMensagens(
  requisicao: Request,
): Promise<{ readonly lote: boolean; readonly mensagens: ReadonlyArray<Mensagem> } | Response> {
  if (requisicao.method !== 'POST') {
    return erroJsonRpc(
      STATUS_METODO_NAO_PERMITIDO,
      ERRO_DE_PEDIDO,
      'Use POST: este servidor não abre fluxo de eventos',
    );
  }
  if (!(requisicao.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) {
    return erroJsonRpc(STATUS_TIPO_NAO_SUPORTADO, ERRO_DE_PEDIDO, 'O corpo precisa ser application/json');
  }
  const lido = esquemaDoLote.safeParse(await lerCorpo(requisicao));
  if (!lido.success) return erroJsonRpc(STATUS_PEDIDO_INVALIDO, ERRO_DE_LEITURA, 'Mensagem JSON-RPC inválida');
  return Array.isArray(lido.data) ? { lote: true, mensagens: lido.data } : { lote: false, mensagens: [lido.data] };
}

export class TransporteDeUmaRequisicao {
  onclose?: () => void;
  onerror?: (erro: Error) => void;
  onmessage?: (mensagem: unknown) => void;

  readonly #respostas = new Map<Identificador, unknown>();
  #pendentes = new Set<Identificador>();
  #concluir: () => void = () => undefined;

  start(): Promise<void> {
    return Promise.resolve();
  }

  send(mensagem: unknown): Promise<void> {
    const id = idDaResposta(mensagem);
    if (id === undefined || !this.#pendentes.has(id)) return Promise.resolve();
    this.#respostas.set(id, mensagem);
    this.#pendentes.delete(id);
    if (this.#pendentes.size === 0) this.#concluir();
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.onclose?.();
    return Promise.resolve();
  }

  async atender(requisicao: Request): Promise<Response> {
    const lidas = await lerMensagens(requisicao);
    if (lidas instanceof Response) return lidas;
    const ids = lidas.mensagens.map(idDoPedido).filter((id): id is Identificador => id !== undefined);
    this.#pendentes = new Set(ids);
    const todasRespondidas = new Promise<void>((resolver) => {
      this.#concluir = resolver;
    });
    for (const mensagem of lidas.mensagens) this.onmessage?.(mensagem);
    if (ids.length === 0) return new Response(null, { status: STATUS_ACEITO });
    await todasRespondidas;
    const respostas = ids.map((id) => this.#respostas.get(id));
    return new Response(JSON.stringify(lidas.lote ? respostas : respostas[0]), {
      status: STATUS_OK,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
}
