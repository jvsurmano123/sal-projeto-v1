import type { UsuarioParaAutorizar } from '@central/dominio';

export type UsuarioAutenticado = { readonly id: string };

export type VerificadorDeSessao = (token: string) => Promise<UsuarioAutenticado | undefined>;

export type LeitorDoUsuarioParaAutorizar = (usuarioId: string) => Promise<UsuarioParaAutorizar>;

const PREFIXO_BEARER = /^bearer\s+(\S+)$/i;

export function tokenDaRequisicao(requisicao: Request): string | undefined {
  const cabecalho = requisicao.headers.get('authorization') ?? '';
  return PREFIXO_BEARER.exec(cabecalho.trim())?.[1];
}
