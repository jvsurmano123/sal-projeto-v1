import {
  autorizar,
  compararVedacaoPlanejada,
  type RecusaNaFazenda,
  sucesso,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { FichaDoPasto } from './tiposDaFichaDoPasto.ts';
import type { LeitorDePastagem } from './portas.ts';

export type {
  AvaliacaoDoPasto,
  EventoDaFichaDoPasto,
  FichaDoPasto,
  TratoExecutadoDoPasto,
  VedacaoRealizadaDoPasto,
} from './tiposDaFichaDoPasto.ts';

export type DependenciasDaFichaDoPasto = { readonly pastagem: LeitorDePastagem };

export type ComandoDeConsultarFichaDoPasto = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pastoId: string;
};

export type ErroDeConsultarFichaDoPasto = RecusaNaFazenda | FalhaDeConexao;

export const FICHA_VAZIA: FichaDoPasto = {
  ultimaAvaliacao: null,
  tratos: [],
  linhaDoTempo: [],
  vedacoesPlanejadas: [],
  vedacoesRealizadas: [],
  comparacaoDaVedacao: compararVedacaoPlanejada(null, []),
  ocupacao: null,
};

export function criarConsultarFichaDoPasto({ pastagem }: DependenciasDaFichaDoPasto) {
  return async function consultarFichaDoPasto({
    usuario,
    fazendaId,
    pastoId,
  }: ComandoDeConsultarFichaDoPasto): Promise<Resultado<FichaDoPasto, ErroDeConsultarFichaDoPasto>> {
    const autorizado = autorizar(usuario, { tipo: 'ver_a_fazenda' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const ler = pastagem.lerFichaDoPasto;
    if (ler === undefined) return sucesso(FICHA_VAZIA);
    return ler(fazendaId, pastoId);
  };
}
