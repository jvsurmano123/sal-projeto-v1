import type { UsuarioParaAutorizar } from '@central/dominio';

export type NivelDaSessao = 'aal1' | 'aal2';

export type UsuarioAutenticado = { readonly id: string; readonly nivelDaSessao: NivelDaSessao };

export type VerificadorDeSessao = (token: string) => Promise<UsuarioAutenticado | undefined>;

export type ConsultaDoSegundoFator = (usuarioId: string) => Promise<boolean>;

export type ConsultaDaPessoaAtiva = (usuarioId: string) => Promise<boolean>;

export type LeitorDoUsuarioParaAutorizar = (usuarioId: string) => Promise<UsuarioParaAutorizar>;

const PREFIXO_BEARER = /^bearer\s+(\S+)$/i;

export function tokenDaRequisicao(requisicao: Request): string | undefined {
  const cabecalho = requisicao.headers.get('authorization') ?? '';
  return PREFIXO_BEARER.exec(cabecalho.trim())?.[1];
}

export async function faltaOSegundoFator(
  usuario: UsuarioAutenticado,
  exigeSegundoFator: ConsultaDoSegundoFator,
): Promise<boolean> {
  return usuario.nivelDaSessao !== 'aal2' && (await exigeSegundoFator(usuario.id));
}
