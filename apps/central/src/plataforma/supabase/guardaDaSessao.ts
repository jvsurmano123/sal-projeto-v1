type Campo = 'refresh_token' | 'access_token';

type Origem = { readonly campo: Campo; readonly valor: string };

export type GuardaDaSessao = {
  readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  readonly fetch: typeof fetch;
};

const CHAVE_DA_SESSAO = /^sb-.+-auth-token$/;
const RENOVACAO = 'grant_type=refresh_token';
const USUARIO = /\/auth\/v1\/user(\?|$)/;
const PEDIDO_RECUSADO = 400;

function campoDoTexto(texto: string | null, campo: Campo): string | null {
  try {
    const lido: unknown = JSON.parse(texto ?? 'null');
    if (typeof lido !== 'object' || lido === null) return null;
    const valor: unknown = Reflect.get(lido, campo);
    return typeof valor === 'string' ? valor : null;
  } catch {
    return null;
  }
}

function enderecoDe(pedido: RequestInfo | URL): string {
  if (typeof pedido === 'string') return pedido;
  return pedido instanceof URL ? pedido.href : pedido.url;
}

function origemDoPedido(pedido: RequestInfo | URL, opcoes: RequestInit | undefined): Origem | null {
  const endereco = enderecoDe(pedido);
  if (endereco.includes(RENOVACAO)) {
    const valor = campoDoTexto(typeof opcoes?.body === 'string' ? opcoes.body : null, 'refresh_token');
    return valor === null ? null : { campo: 'refresh_token', valor };
  }
  if (!USUARIO.test(endereco)) return null;
  const valor = new Headers(opcoes?.headers).get('Authorization')?.replace(/^Bearer /, '') ?? '';
  return valor === '' ? null : { campo: 'access_token', valor };
}

function semSessaoParaRenovar(): Response {
  const corpo = { code: 'refresh_token_not_found', message: 'Sessão encerrada neste aparelho' };
  return new Response(JSON.stringify(corpo), {
    status: PEDIDO_RECUSADO,
    headers: { 'content-type': 'application/json' },
  });
}

export function criarGuardaDaSessao(armazenamento: Storage): GuardaDaSessao {
  const renovadas = new Map<string, string>();
  let chaveDaSessao: string | null = null;
  let recusada: Origem | null = null;
  const guardado = (campo: Campo) =>
    chaveDaSessao === null ? null : campoDoTexto(armazenamento.getItem(chaveDaSessao), campo);

  const anotar = async (resposta: Response, origem: Origem): Promise<void> => {
    if (!resposta.ok) {
      recusada = origem;
      return;
    }
    if (origem.campo !== 'refresh_token') return;
    const nova = campoDoTexto(await resposta.clone().text(), 'refresh_token');
    if (nova !== null) renovadas.set(nova, origem.valor);
  };

  return {
    storage: {
      getItem: (chave) => {
        if (CHAVE_DA_SESSAO.test(chave)) chaveDaSessao = chave;
        return armazenamento.getItem(chave);
      },
      setItem: (chave, texto) => {
        if (CHAVE_DA_SESSAO.test(chave)) {
          chaveDaSessao = chave;
          const nova = campoDoTexto(texto, 'refresh_token');
          const anterior = nova === null ? undefined : renovadas.get(nova);
          const atual = guardado('refresh_token');
          if (anterior !== undefined && atual !== anterior && atual !== nova) return;
        }
        armazenamento.setItem(chave, texto);
      },
      removeItem: (chave) => {
        if (CHAVE_DA_SESSAO.test(chave) && recusada !== null) {
          const atual = campoDoTexto(armazenamento.getItem(chave), recusada.campo);
          if (atual !== null && atual !== recusada.valor) return;
        }
        armazenamento.removeItem(chave);
      },
    },
    fetch: async (pedido, opcoes) => {
      const origem = origemDoPedido(pedido, opcoes);
      if (origem === null) return fetch(pedido, opcoes);
      const encerrada = origem.campo === 'refresh_token' && guardado('refresh_token') === null;
      const resposta = encerrada ? semSessaoParaRenovar() : await fetch(pedido, opcoes);
      await anotar(resposta, origem);
      return resposta;
    },
  };
}
