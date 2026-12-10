import {
  decidirAberturaDaFazenda,
  falha,
  sucesso,
  type AberturaDaFazendaGravada,
  type RecusaDaAberturaDaFazenda,
  type Resultado,
  type ResumoParaAbrirFazenda,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { Leitura } from '../../compartilhado/portas.ts';
import type { FalhaDaGravacaoDaGestao } from '../portas.ts';

export type PedidoDeAberturaDaFazenda = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly autorId: string;
};

export type RepositorioDaAberturaDaFazenda = {
  readonly lerResumo: (fazendaId: string) => Leitura<ResumoParaAbrirFazenda | null>;
  readonly abrir: (
    pedido: PedidoDeAberturaDaFazenda,
  ) => Promise<Resultado<AberturaDaFazendaGravada, FalhaDaGravacaoDaGestao | RecusaDaAberturaDaFazenda>>;
};

export type FazendaAbertaNaImplantacao = AberturaDaFazendaGravada & { readonly fazendaId: string };

export type ErroDeAbrirFazenda = RecusaDaAberturaDaFazenda | FalhaDaGravacaoDaGestao;

export function criarAbrirFazenda({ repositorio }: { readonly repositorio: RepositorioDaAberturaDaFazenda }) {
  return async (pedido: {
    readonly chave: string;
    readonly fazendaId: string;
    readonly autor: UsuarioParaAutorizar;
  }): Promise<Resultado<FazendaAbertaNaImplantacao, ErroDeAbrirFazenda>> => {
    const { chave, fazendaId, autor } = pedido;
    const resumo = await repositorio.lerResumo(fazendaId);
    if (!resumo.ok) return resumo;
    if (resumo.valor === null) return falha({ codigo: 'registro_nao_encontrado' });
    const decidido = decidirAberturaDaFazenda(resumo.valor, autor);
    if (!decidido.ok) return decidido;
    if (decidido.valor.tipo === 'ja_aberta') return sucesso({ fazendaId, ...decidido.valor.abertura });
    const aberta = await repositorio.abrir({ chave, fazendaId, autorId: autor.id });
    return aberta.ok ? sucesso({ fazendaId, ...aberta.valor }) : aberta;
  };
}
