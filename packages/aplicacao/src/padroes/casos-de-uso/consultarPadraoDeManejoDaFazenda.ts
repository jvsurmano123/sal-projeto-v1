import {
  autorizar,
  parametrosDeManejoDaFazenda,
  sucesso,
  type CurvaDeGanhoDoGrupo,
  type ErroDoManejoDaFazenda,
  type ParametrosDeManejo,
  type RecusaNaFazenda,
  type Resultado,
  type TamanhoMaximoDeLote,
  type UsuarioParaAutorizar,
  type VersaoDePadraoUsada,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { lerPadraoDeManejoVigente, type PadraoSemVersaoPublicada } from '../padraoPublicado.ts';
import type {
  AjusteDaFazendaRegistrado,
  RepositorioDeAjustesDaFazenda,
  RepositorioDoPadraoDeManejo,
} from '../portas.ts';

export type PedidoDoPadraoDaFazenda = { readonly usuario: UsuarioParaAutorizar; readonly fazendaId: string };

export type PadraoDeManejoDaFazenda = {
  readonly parametros: ParametrosDeManejo;
  readonly parametrosDoPadrao: ParametrosDeManejo;
  readonly tamanhoMaximoDeLote: TamanhoMaximoDeLote;
  readonly curvasDeGanho: ReadonlyArray<CurvaDeGanhoDoGrupo>;
  readonly versaoUsada: VersaoDePadraoUsada;
  readonly ajuste: AjusteDaFazendaRegistrado | null;
};

export type ErroDeConsultarPadraoDeManejoDaFazenda =
  RecusaNaFazenda | FalhaDeConexao | PadraoSemVersaoPublicada | ErroDoManejoDaFazenda;

export type DependenciasDeConsultarPadraoDeManejoDaFazenda = {
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
};

export function criarConsultarPadraoDeManejoDaFazenda(dependencias: DependenciasDeConsultarPadraoDeManejoDaFazenda) {
  return async function consultarPadraoDeManejoDaFazenda(
    pedido: PedidoDoPadraoDaFazenda,
  ): Promise<Resultado<PadraoDeManejoDaFazenda, ErroDeConsultarPadraoDeManejoDaFazenda>> {
    const autorizado = autorizar(pedido.usuario, { tipo: 'ver_a_fazenda' }, { id: pedido.fazendaId });
    if (!autorizado.ok) return autorizado;
    const vigente = await lerPadraoDeManejoVigente(dependencias.padroes);
    if (!vigente.ok) return vigente;
    const ajuste = await dependencias.ajustes.ler(pedido.fazendaId);
    if (!ajuste.ok) return ajuste;
    const { padrao, versao } = vigente.valor;
    const parametros = parametrosDeManejoDaFazenda(padrao.parametros, ajuste.valor?.ajuste);
    if (!parametros.ok) return parametros;
    return sucesso({
      parametros: parametros.valor,
      parametrosDoPadrao: padrao.parametros,
      tamanhoMaximoDeLote: padrao.tamanhoMaximoDeLote,
      curvasDeGanho: padrao.curvasDeGanho,
      versaoUsada: versao,
      ajuste: ajuste.valor,
    });
  };
}
