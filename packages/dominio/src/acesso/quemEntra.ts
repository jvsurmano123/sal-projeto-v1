import { codigoProvisorioValido } from './codigoProvisorio.ts';
import { emailInternoDoUsuario } from './emailInterno.ts';
import { normalizarNomeDeUsuario } from './nomeDeUsuario.ts';

export type QuemEntra =
  | { readonly tipo: 'email'; readonly email: string }
  | { readonly tipo: 'usuario'; readonly usuario: string; readonly email: string };

export function identificarQuemEntra(informado: string): QuemEntra {
  const limpo = informado.trim();
  if (limpo.includes('@')) return { tipo: 'email', email: limpo };
  const usuario = normalizarNomeDeUsuario(limpo);
  return { tipo: 'usuario', usuario, email: emailInternoDoUsuario(usuario) };
}

export function senhaPodeSerCodigoProvisorio(quem: QuemEntra, senha: string): boolean {
  return quem.tipo === 'usuario' && codigoProvisorioValido(senha);
}
