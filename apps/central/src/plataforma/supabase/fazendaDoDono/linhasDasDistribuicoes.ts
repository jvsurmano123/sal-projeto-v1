export const DIAS_DO_HISTORICO = 30;

export type LinhaDaDistribuicao = {
  readonly id: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly situacao: string;
  readonly payload: unknown;
};

export type LinhasDasDistribuicoes = {
  readonly fuso: string;
  readonly agora: number;
  readonly inicio: string;
  readonly fim: string;
  readonly eventos: ReadonlyArray<LinhaDaDistribuicao>;
  readonly anterioresDoReservatorio?: ReadonlyArray<LinhaDaDistribuicao>;
  readonly eventosDoRebanho: ReadonlyArray<{
    readonly id: string;
    readonly tipo: string;
    readonly dia_fato: string;
    readonly payload: unknown;
  }>;
  readonly cochos: ReadonlyArray<{ readonly id: string; readonly pasto_id: string }>;
  readonly pastos: ReadonlyArray<{
    readonly id: string;
    readonly nome: string;
    readonly retiro_id: string | null;
    readonly ativo: boolean;
  }>;
  readonly retiros: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly pesos: ReadonlyArray<{ readonly suplementoId: string; readonly pesoKg: number }>;
  readonly nomes: ReadonlyArray<{ readonly usuarioId: string; readonly nome: string }>;
  readonly lotes: ReadonlyArray<{
    readonly id: string;
    readonly nome: string;
    readonly situacao: string;
    readonly criado_em: string | null;
  }>;
  readonly composicoes: ReadonlyArray<{
    readonly lote_id: string;
    readonly categoria_id: string;
    readonly cabecas: number;
  }>;
  readonly panItens: ReadonlyArray<{
    readonly documento_versao_id: string;
    readonly categoria_id: string;
    readonly mes: number;
    readonly g_cab_dia: number | null;
  }>;
  readonly panRebanho: ReadonlyArray<{
    readonly documento_versao_id: string;
    readonly categoria_id: string;
    readonly mes: number;
    readonly cabecas: number;
  }>;
  readonly panPublicados: ReadonlyArray<{ readonly ano: number; readonly versao_publicada_id: string }>;
  readonly suplementos: ReadonlyArray<{ readonly id: string; readonly consumo_referencia_g: number | null }>;
};
