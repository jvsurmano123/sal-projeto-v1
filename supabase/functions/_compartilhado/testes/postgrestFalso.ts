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
    return responder ? responder(pedido) : Response.json({ code: 'PGRST205', message: 'sem rota' }, { status: 404 });
  });
  try {
    await executar(`http://127.0.0.1:${String(servidor.addr.port)}`, pedidos);
  } finally {
    await servidor.shutdown();
  }
}

export const AMBIENTE_DO_POSTGREST_FALSO = { chaveDeServico: 'chave-de-servico-de-teste' } as const;
