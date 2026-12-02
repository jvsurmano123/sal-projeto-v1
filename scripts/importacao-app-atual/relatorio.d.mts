import type {
  Conferencia,
  ConsultoresEmRevisao,
  FazendaConferida,
  ItemDaFazenda,
  LeituraDaConferencia,
  LoteSemCategoria,
  LoteSemPasto,
  PastoSemForrageira,
} from './conferir.mjs';

export type PendenciasDaFazenda = {
  fazenda: FazendaConferida;
  lotesSemCategoria: LoteSemCategoria[];
  lotesSemPasto: LoteSemPasto[];
  pastosSemForrageira: PastoSemForrageira[];
  insumosSemCusto: ItemDaFazenda[];
  suplementosSemTipo: ItemDaFazenda[];
  consultoresEmRevisao: ConsultoresEmRevisao[];
  pesoDoSacoFaltando: boolean;
  total: number;
};

export type PendenciasDaImportacao = {
  fazendas: PendenciasDaFazenda[];
  total: number;
  consultoresSemFazenda: ConsultoresEmRevisao[];
  foraDaImportacao: Record<string, number>;
};

export function montarPendencias(lido: LeituraDaConferencia): PendenciasDaImportacao;
export function escreverRelatorio(entrada: {
  conferencias: Conferencia[];
  pendencias: PendenciasDaImportacao;
  ambiente: string;
  agora: Date | string;
}): string;
