import {
  autorizar,
  parametrosDeManejoDaFazenda,
  type AjusteLocalDaFazenda,
  type ErroDoManejoDaFazenda,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import { lerPadraoDeManejoVigente, type PadraoSemVersaoPublicada } from '../padraoPublicado.ts';
import type {
  AjusteDaFazendaRegistrado,
  RepositorioDeAjustesDaFazenda,
  RepositorioDoPadraoDeManejo,
} from '../portas.ts';

export type ComandoDeAjustarPadraoDaFazenda = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly ajuste: AjusteLocalDaFazenda;
};

export type ErroDeAjustarPadraoDaFazenda =
  RecusaNaFazenda | FalhaDeConexao | PadraoSemVersaoPublicada | ErroDoManejoDaFazenda;

export type DependenciasDeAjustarPadraoDaFazenda = {
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
  readonly relogio: Relogio;
};

export function criarAjustarPadraoDaFazenda(dependencias: DependenciasDeAjustarPadraoDaFazenda) {
  return async function ajustarPadraoDaFazenda(
    comando: ComandoDeAjustarPadraoDaFazenda,
  ): Promise<Resultado<AjusteDaFazendaRegistrado, ErroDeAjustarPadraoDaFazenda>> {
    const { usuario, fazendaId, ajuste } = comando;
    const acao = { tipo: 'ajustar_padrao_da_fazenda', justificativa: ajuste.justificativa } as const;
    const autorizado = autorizar(usuario, acao, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const vigente = await lerPadraoDeManejoVigente(dependencias.padroes);
    if (!vigente.ok) return vigente;
    const ajustado = parametrosDeManejoDaFazenda(vigente.valor.padrao.parametros, ajuste);
    if (!ajustado.ok) return ajustado;
    return dependencias.ajustes.salvar(fazendaId, {
      ajuste,
      autorId: usuario.id,
      registradoEm: dependencias.relogio.agora(),
    });
  };
}
