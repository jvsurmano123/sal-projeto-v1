import type { PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/matrizDePermissoes.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type PapelNoComando = PerfilDaFazenda | PapelDaMaxima | 'dono_cliente';

export type RecusaDoComando =
  | { readonly codigo: 'sem_vinculo_com_a_fazenda' }
  | { readonly codigo: 'acao_fora_do_perfil' }
  | { readonly codigo: 'situacao_nao_permite' }
  | { readonly codigo: 'motivo_obrigatorio' }
  | { readonly codigo: 'registro_nao_encontrado' };

export type ContextoDoComando = {
  readonly autor: UsuarioParaAutorizar;
  readonly agora: string;
};

export function papeisNaFazenda(autor: UsuarioParaAutorizar, fazendaId: string): ReadonlyArray<PapelNoComando> {
  return autor.vinculos
    .filter((vinculo) => vinculo.fazendaId === fazendaId)
    .map((vinculo) => (vinculo.papel === 'usuario_fazenda' ? vinculo.perfil : vinculo.papel));
}

export function exigirPapel(
  autor: UsuarioParaAutorizar,
  fazendaId: string,
  permitidos: ReadonlyArray<PapelNoComando>,
): Resultado<ReadonlyArray<PapelNoComando>, RecusaDoComando> {
  const papeis = papeisNaFazenda(autor, fazendaId);
  if (papeis.length === 0) return falha({ codigo: 'sem_vinculo_com_a_fazenda' });
  return papeis.some((papel) => permitidos.includes(papel))
    ? sucesso(papeis)
    : falha({ codigo: 'acao_fora_do_perfil' });
}

export const CONSULTORES_DA_FAZENDA = ['consultor_responsavel', 'consultor_secundario'] as const;
export const DONOS_DA_FAZENDA = ['admin', 'dono_cliente'] as const;

export function estaEmBranco(texto: string): boolean {
  return texto.trim() === '';
}
