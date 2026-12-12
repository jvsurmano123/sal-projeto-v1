import {
  decidirSaldoInicialDaImplantacao,
  falha,
  sucesso,
  type RecusaDoSaldoInicial,
  type Resultado,
  type SituacaoDoSaldoInicial,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Leitura } from '../../compartilhado/portas.ts';
import type { FalhaDaGravacaoDaGestao } from '../portas.ts';

export type PedidoDoSaldoInicial = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly insumoId: string;
  readonly quilos: number;
};

export type RepositorioDoSaldoInicial = {
  readonly lerSituacao: (fazendaId: string, insumoId: string) => Leitura<SituacaoDoSaldoInicial | null>;
  readonly gravar: (
    pedido: PedidoDoSaldoInicial & { readonly autorId: string },
  ) => Promise<Resultado<{ readonly gravadoEm: string }, FalhaDaGravacaoDaGestao | RecusaDoSaldoInicial>>;
};

export type SaldoInicialGravado = PedidoDoSaldoInicial & { readonly gravadoEm: string };

export type ErroDoSaldoInicial = RecusaDoSaldoInicial | FalhaDaGravacaoDaGestao;

export function criarGravarSaldoInicialDaImplantacao({
  repositorio,
}: {
  readonly repositorio: RepositorioDoSaldoInicial;
}) {
  return async (
    pedido: PedidoDoSaldoInicial & { readonly autor: UsuarioParaAutorizar },
  ): Promise<Resultado<SaldoInicialGravado, ErroDoSaldoInicial>> => {
    const { autor, ...pedidoDoSaldo } = pedido;
    const situacao = await repositorio.lerSituacao(pedidoDoSaldo.fazendaId, pedidoDoSaldo.insumoId);
    if (!situacao.ok) return situacao;
    if (situacao.valor === null) return falha({ codigo: 'registro_nao_encontrado' });
    const decidido = decidirSaldoInicialDaImplantacao(situacao.valor, pedidoDoSaldo.quilos, autor);
    if (!decidido.ok) return decidido;
    const gravado = await repositorio.gravar({ ...pedidoDoSaldo, autorId: autor.id });
    return gravado.ok ? sucesso({ ...pedidoDoSaldo, gravadoEm: gravado.valor.gravadoEm }) : gravado;
  };
}
