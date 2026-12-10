import {
  autorizar,
  compararVedacaoPlanejada,
  type ComparacaoDaVedacaoPlanejada,
  type DiaDaFazenda,
  type PeriodoDeVedacao,
  type RecusaNaFazenda,
  sucesso,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { LeitorDePastagem } from './portas.ts';

export type AvaliacaoDoPasto = {
  readonly dia: DiaDaFazenda;
  readonly condicao: string | null;
  readonly infestacao: number | null;
  readonly perfilDeInvasoras: string | null;
  readonly aguada: string | null;
  readonly cerca: string | null;
};

export type TratoExecutadoDoPasto = {
  readonly dia: DiaDaFazenda;
  readonly operacao: string;
  readonly areaFeitaHa: number;
  readonly quantidadeKg: number | null;
};

export type EventoDaFichaDoPasto = {
  readonly dia: DiaDaFazenda;
  readonly tipo: 'avaliacao' | 'trato' | 'vedacao' | 'lote';
  readonly titulo: string;
  readonly detalhe: string;
};

export type VedacaoRealizadaDoPasto = PeriodoDeVedacao & { readonly motivo: 'vedacao' | 'reforma' };

export type FichaDoPasto = {
  readonly ultimaAvaliacao: AvaliacaoDoPasto | null;
  readonly tratos: ReadonlyArray<TratoExecutadoDoPasto>;
  readonly linhaDoTempo: ReadonlyArray<EventoDaFichaDoPasto>;
  readonly vedacoesPlanejadas: ReadonlyArray<PeriodoDeVedacao>;
  readonly vedacoesRealizadas: ReadonlyArray<VedacaoRealizadaDoPasto>;
  readonly comparacaoDaVedacao: ComparacaoDaVedacaoPlanejada;
  readonly ocupacao: { readonly lotes: ReadonlyArray<{ readonly nome: string; readonly cabecas: number }> } | null;
};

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
