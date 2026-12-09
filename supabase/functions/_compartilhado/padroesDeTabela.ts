import type { Relogio } from '@central/aplicacao';
import { autorizar, criarFuso, falha, paraDiaDaFazenda, sucesso, type Resultado } from '@central/dominio';
import type { ConteudoDoPadraoDeTabela, TipoDePadraoDeTabela } from '@central/contratos';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ErroDoPadraoDeTabela = { readonly codigo: string };

export type PedidoDePublicacaoDoPadraoDeTabela = {
  readonly usuario: { readonly id: string };
  readonly tipo: TipoDePadraoDeTabela;
  readonly conteudo: ConteudoDoPadraoDeTabela;
  readonly fuso: string;
};

export type RepositorioDosPadroesDeTabela = {
  readonly proximoNumero: (tipo: TipoDePadraoDeTabela) => Promise<Resultado<number, ErroDoPadraoDeTabela>>;
  readonly publicar: (pedido: {
    readonly tipo: TipoDePadraoDeTabela;
    readonly numero: number;
    readonly conteudo: ConteudoDoPadraoDeTabela;
    readonly vigenteDesde: string;
    readonly autorId: string;
  }) => Promise<Resultado<null, ErroDoPadraoDeTabela>>;
};

export type ServidorDosPadroesDeTabela = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly repositorio: RepositorioDosPadroesDeTabela;
  readonly relogio: Relogio;
};

export async function publicarPadraoDeTabela(
  servidor: ServidorDosPadroesDeTabela,
  pedido: PedidoDePublicacaoDoPadraoDeTabela,
): Promise<Resultado<number, ErroDoPadraoDeTabela>> {
  const autor = await servidor.lerUsuarioParaAutorizar(pedido.usuario.id);
  const permitido = autorizar(autor, { tipo: 'publicar_padroes_maxima' });
  if (!permitido.ok) return permitido;
  const fuso = criarFuso(pedido.fuso);
  if (!fuso.ok) return falha({ codigo: 'campo_invalido' });
  const vigenteDesde = paraDiaDaFazenda(servidor.relogio.agora(), fuso.valor);
  const numero = await servidor.repositorio.proximoNumero(pedido.tipo);
  if (!numero.ok) return numero;
  const publicado = await servidor.repositorio.publicar({
    tipo: pedido.tipo,
    numero: numero.valor,
    conteudo: pedido.conteudo,
    vigenteDesde,
    autorId: autor.id,
  });
  return publicado.ok ? sucesso(numero.valor) : publicado;
}
