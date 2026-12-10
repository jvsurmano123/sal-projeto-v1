import type { ComparacaoDaVedacaoPlanejada, DiaDaFazenda, PeriodoDeVedacao } from '@central/dominio';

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
