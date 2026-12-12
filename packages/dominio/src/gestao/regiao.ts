import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const TAMANHO_MAXIMO_DO_NOME_DA_REGIAO = 80;

export type PedidoDeRegiao = {
  readonly tipo: 'criar' | 'renomear';
  readonly id: string;
  readonly nome: string;
};

export type RecusaDaRegiao =
  { readonly codigo: 'acao_fora_do_papel_na_equipe' } | { readonly codigo: 'nome_obrigatorio' };

export function podeGerirRegioes(autor: UsuarioParaAutorizar): boolean {
  return autor.equipeMaxima.includes('diretoria');
}

export function decidirRegiao(
  autor: UsuarioParaAutorizar,
  pedido: PedidoDeRegiao,
): Resultado<PedidoDeRegiao, RecusaDaRegiao> {
  if (!podeGerirRegioes(autor)) return falha({ codigo: 'acao_fora_do_papel_na_equipe' });
  const nome = pedido.nome.trim();
  if (nome === '') return falha({ codigo: 'nome_obrigatorio' });
  return sucesso({ ...pedido, nome });
}
