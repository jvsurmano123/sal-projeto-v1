import {
  decidirRegiao,
  sucesso,
  type PedidoDeRegiao,
  type RecusaDaRegiao,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDaGravacaoDaRegiao, RepositorioDeRegioes } from './portas.ts';

export type DependenciasDasRegioes = {
  readonly regioes: RepositorioDeRegioes;
};

export type RegiaoGerida = { readonly id: string };

export type ErroDaRegiao = RecusaDaRegiao | FalhaDaGravacaoDaRegiao;

export function criarGerirRegiao(dependencias: DependenciasDasRegioes) {
  return async (
    autor: UsuarioParaAutorizar,
    pedido: PedidoDeRegiao,
  ): Promise<Resultado<RegiaoGerida, ErroDaRegiao>> => {
    const decidido = decidirRegiao(autor, pedido);
    if (!decidido.ok) return decidido;
    const { tipo, id, nome } = decidido.valor;
    const gravado =
      tipo === 'criar'
        ? await dependencias.regioes.criar(autor.id, id, nome)
        : await dependencias.regioes.renomear(autor.id, id, nome);
    return gravado.ok ? sucesso({ id }) : gravado;
  };
}
