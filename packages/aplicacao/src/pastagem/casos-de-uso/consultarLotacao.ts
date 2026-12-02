import { autorizar, type RecusaNaFazenda, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { LotacaoConsultada } from '../lotacaoConsultada.ts';
import {
  lerLotacao,
  type DependenciasDaLotacao,
  type ErroDaConsultaDaLotacao,
  type PedidoDeLotacao,
} from '../lerLotacao.ts';

export type ComandoDeConsultarLotacao = PedidoDeLotacao & { readonly usuario: UsuarioParaAutorizar };

export type ErroDeConsultarLotacao = RecusaNaFazenda | ErroDaConsultaDaLotacao;

export function criarConsultarLotacao(dependencias: DependenciasDaLotacao) {
  return async function consultarLotacao(
    comando: ComandoDeConsultarLotacao,
  ): Promise<Resultado<LotacaoConsultada, ErroDeConsultarLotacao>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    return lerLotacao(dependencias, comando);
  };
}
