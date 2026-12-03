import { autorizar, sucesso, type RecusaNaFazenda, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import { montarCadastroDaLotacao, type CadastroDaLotacao } from '../cadastroDaLotacao.ts';
import type { LotacaoConsultada } from '../lotacaoConsultada.ts';
import {
  calcularLotacao,
  lerDadosDaLotacao,
  type DependenciasDaLotacao,
  type ErroDaConsultaDaLotacao,
  type PedidoDeLotacao,
} from '../lerLotacao.ts';
import type { LeitorDoCadastroDaPastagem } from '../portas.ts';

export type DependenciasDeConsultarLotacao = DependenciasDaLotacao & {
  readonly cadastro: Pick<LeitorDoCadastroDaPastagem, 'lerRetiros' | 'lerForrageiras'>;
};

export type ComandoDeConsultarLotacao = PedidoDeLotacao & { readonly usuario: UsuarioParaAutorizar };

export type ErroDeConsultarLotacao = RecusaNaFazenda | ErroDaConsultaDaLotacao;

export type LotacaoParaATela = LotacaoConsultada & { readonly cadastro: CadastroDaLotacao };

export function criarConsultarLotacao(dependencias: DependenciasDeConsultarLotacao) {
  return async function consultarLotacao(
    comando: ComandoDeConsultarLotacao,
  ): Promise<Resultado<LotacaoParaATela, ErroDeConsultarLotacao>> {
    const autorizacao = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, comando.fazenda);
    if (!autorizacao.ok) {
      return autorizacao;
    }
    const fazendaId = comando.fazenda.id;
    const [lidos, retiros, forrageiras] = await Promise.all([
      lerDadosDaLotacao(dependencias, fazendaId),
      dependencias.cadastro.lerRetiros(fazendaId),
      dependencias.cadastro.lerForrageiras(),
    ]);
    if (!lidos.ok) {
      return lidos;
    }
    const lotacao = calcularLotacao(dependencias.relogio, comando, lidos.valor);
    if (!lotacao.ok) {
      return lotacao;
    }
    const cadastro = montarCadastroDaLotacao(lidos.valor, { retiros, forrageiras }, lotacao.valor.referencia);
    return sucesso({ ...lotacao.valor, cadastro });
  };
}
