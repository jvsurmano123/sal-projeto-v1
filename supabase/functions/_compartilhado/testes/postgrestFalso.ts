export type PedidoRecebido = {
  readonly caminho: string;
  readonly busca: URLSearchParams;
  readonly corpo: unknown;
};

export type RespostasDoPostgrest = Readonly<Record<string, (pedido: PedidoRecebido) => Response>>;

function corpoRecebido(texto: string): unknown {
  if (texto === '') return undefined;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

async function respeitarAPagina(resposta: Response, busca: URLSearchParams): Promise<Response> {
  const limite = busca.get('limit');
  if (limite === null || !resposta.ok) return resposta;
  const corpo: unknown = await resposta
    .clone()
    .json()
    .catch(() => undefined);
  if (!Array.isArray(corpo)) return resposta;
  const inicio = Number(busca.get('offset') ?? '0');
  return Response.json(corpo.slice(inicio, inicio + Number(limite)), { status: resposta.status });
}

export async function comPostgrestFalso(
  respostas: RespostasDoPostgrest,
  executar: (url: string, pedidos: ReadonlyArray<PedidoRecebido>) => Promise<void>,
): Promise<void> {
  const pedidos: PedidoRecebido[] = [];
  const servidor = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => undefined }, async (requisicao) => {
    const endereco = new URL(requisicao.url);
    const caminho = endereco.pathname.replace('/rest/v1/', '');
    const texto = await requisicao.text();
    const pedido: PedidoRecebido = { caminho, busca: endereco.searchParams, corpo: corpoRecebido(texto) };
    pedidos.push(pedido);
    const responder = respostas[caminho];
    return responder
      ? respeitarAPagina(responder(pedido), pedido.busca)
      : Response.json({ code: 'PGRST205', message: 'sem rota' }, { status: 404 });
  });
  try {
    await executar(`http://127.0.0.1:${String(servidor.addr.port)}`, pedidos);
  } finally {
    await servidor.shutdown();
  }
}

export const AMBIENTE_DO_POSTGREST_FALSO = { chaveDeServico: 'chave-de-servico-de-teste' } as const;
