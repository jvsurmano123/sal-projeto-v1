const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SessaoDoAgente = { readonly clienteOauthId: string; readonly sessaoId: string };

function cargaDoToken(token: string): unknown {
  const carga = token.split('.')[1] ?? '';
  try {
    const binario = atob(carga.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(binario, (letra) => letra.charCodeAt(0))));
  } catch {
    return undefined;
  }
}

export function uuidEm(objeto: unknown, nome: string): string | undefined {
  if (typeof objeto !== 'object' || objeto === null || !(nome in objeto)) return undefined;
  const valor: unknown = Reflect.get(objeto, nome);
  return typeof valor === 'string' && UUID.test(valor) ? valor : undefined;
}

export function sessaoDoAgente(token: string): SessaoDoAgente | undefined {
  const carga = cargaDoToken(token);
  const clienteOauthId = uuidEm(carga, 'client_id');
  const sessaoId = uuidEm(carga, 'session_id');
  return clienteOauthId === undefined || sessaoId === undefined ? undefined : { clienteOauthId, sessaoId };
}
