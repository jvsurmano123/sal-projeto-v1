export const CAMINHO_DOS_METADADOS = '/.well-known/oauth-protected-resource';

const STATUS_OK = 200;
const STATUS_SEM_CONTEUDO = 204;
const STATUS_NAO_AUTENTICADO = 401;
const STATUS_PROIBIDO = 403;
const STATUS_METODO_NAO_PERMITIDO = 405;
const STATUS_DEFEITO = 500;

const CABECALHOS_DO_MCP: Readonly<Record<string, string>> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers':
    'authorization, apikey, content-type, x-client-info, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id, x-requisicao-id',
};

export type ErroDoDesafio = { readonly codigo: string; readonly descricao: string };

function semBarraNoFim(endereco: string): string {
  return endereco.replace(/\/+$/, '');
}

export function enderecoDoRecurso(urlDoSupabase: string): string {
  return `${semBarraNoFim(urlDoSupabase)}/functions/v1/mcp`;
}

export function metadadosDoRecurso(urlDoSupabase: string) {
  return {
    resource: enderecoDoRecurso(urlDoSupabase),
    authorization_servers: [`${semBarraNoFim(urlDoSupabase)}/auth/v1`],
    bearer_methods_supported: ['header'],
    resource_name: 'Central Máxima',
  };
}

function json(corpo: unknown, status: number, cabecalhos: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CABECALHOS_DO_MCP, ...cabecalhos, 'content-type': 'application/json; charset=utf-8' },
  });
}

export function responderPreflight(): Response {
  return new Response(null, { status: STATUS_SEM_CONTEUDO, headers: CABECALHOS_DO_MCP });
}

export function responderMetadados(requisicao: Request, urlDoSupabase: string): Response {
  return requisicao.method === 'GET'
    ? json(metadadosDoRecurso(urlDoSupabase), STATUS_OK)
    : json({ error: 'method_not_allowed' }, STATUS_METODO_NAO_PERMITIDO);
}

export function desafio(urlDoSupabase: string, erro?: ErroDoDesafio): Response {
  const metadados = `${enderecoDoRecurso(urlDoSupabase)}${CAMINHO_DOS_METADADOS}`;
  const partes = [`resource_metadata="${metadados}"`];
  if (erro !== undefined) partes.push(`error="${erro.codigo}"`, `error_description="${erro.descricao}"`);
  const corpo =
    erro === undefined ? { error: 'unauthorized' } : { error: erro.codigo, error_description: erro.descricao };
  return json(corpo, STATUS_NAO_AUTENTICADO, { 'www-authenticate': `Bearer ${partes.join(', ')}` });
}

export function recusa(codigo: string, descricao: string): Response {
  return json({ error: codigo, error_description: descricao }, STATUS_PROIBIDO);
}

export function defeito(): Response {
  return json({ error: 'defeito_interno' }, STATUS_DEFEITO);
}

export function comCabecalhos(resposta: Response, requisicaoId: string): Response {
  const cabecalhos = new Headers(resposta.headers);
  for (const [nome, valor] of Object.entries(CABECALHOS_DO_MCP)) cabecalhos.set(nome, valor);
  cabecalhos.set('x-requisicao-id', requisicaoId);
  return new Response(resposta.body, { status: resposta.status, statusText: resposta.statusText, headers: cabecalhos });
}
