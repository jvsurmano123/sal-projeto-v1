import { autorizar, type Resultado } from '@central/dominio';
import type { ConteudoDoPadraoDeTabela, TipoDePadraoDeTabela } from '@central/contratos';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ErroDoPadraoDeTabela = { readonly codigo: string };

export type PedidoDePublicacaoDoPadraoDeTabela = {
  readonly usuario: { readonly id: string };
  readonly tipo: TipoDePadraoDeTabela;
  readonly conteudo: ConteudoDoPadraoDeTabela;
  readonly chaveDePedido?: string;
};

export type RepositorioDosPadroesDeTabela = {
  readonly publicar: (pedido: {
    readonly tipo: TipoDePadraoDeTabela;
    readonly conteudo: ConteudoDoPadraoDeTabela;
    readonly autorId: string;
    readonly chaveDePedido?: string;
  }) => Promise<Resultado<number, ErroDoPadraoDeTabela>>;
};

export type ServidorDosPadroesDeTabela = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly repositorio: RepositorioDosPadroesDeTabela;
};

export async function publicarPadraoDeTabela(
  servidor: ServidorDosPadroesDeTabela,
  pedido: PedidoDePublicacaoDoPadraoDeTabela,
): Promise<Resultado<number, ErroDoPadraoDeTabela>> {
  const autor = await servidor.lerUsuarioParaAutorizar(pedido.usuario.id);
  const permitido = autorizar(autor, { tipo: 'publicar_padroes_maxima' });
  if (!permitido.ok) return permitido;
  return servidor.repositorio.publicar({
    tipo: pedido.tipo,
    conteudo: pedido.conteudo,
    autorId: autor.id,
    ...(pedido.chaveDePedido === undefined ? {} : { chaveDePedido: pedido.chaveDePedido }),
  });
}
