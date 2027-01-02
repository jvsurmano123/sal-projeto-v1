import {
  decidirRelatorio,
  type ComandoDoRelatorio,
  type RecusaDoRelatorio,
  type RelatorioDaVisita,
  type Resultado,
} from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { FalhaDaGravacaoDaGestao } from '../portas.ts';
import type { RepositorioDoRelatorioDaVisita } from '../portasDoRelatorioDaVisita.ts';
import {
  criarExecutarComando,
  type ErroDoIdDoComando,
  type PedidoDeComando,
  type RegistroGravado,
} from './executarComando.ts';

export type ErroDoComandoDoRelatorio = RecusaDoRelatorio | FalhaDaGravacaoDaGestao | ErroDoIdDoComando;

export function criarExecutarRelatorioDaVisita({
  repositorio,
  relogio,
}: {
  readonly repositorio: RepositorioDoRelatorioDaVisita;
  readonly relogio: Relogio;
}) {
  return async (
    pedido: PedidoDeComando<ComandoDoRelatorio>,
  ): Promise<Resultado<RegistroGravado, ErroDoComandoDoRelatorio>> => {
    const base = await repositorio.lerBase(pedido.id);
    if (!base.ok) return base;
    const executar = criarExecutarComando<RelatorioDaVisita, ComandoDoRelatorio, RecusaDoRelatorio>({
      repositorio,
      relogio,
      decidir: (atual, comando, contexto) => decidirRelatorio({ ...base.valor, atual }, comando, contexto),
    });
    return executar(pedido);
  };
}
