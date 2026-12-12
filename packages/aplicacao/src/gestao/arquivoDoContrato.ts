import type { ContratoValorVersionado } from '@central/dominio';

export const CONTRATO_PDF_MAXIMO_DE_BYTES = 10_485_760;

export type ContratoArquivoRegistrado = {
  readonly id: string;
  readonly contratoId: string;
  readonly clienteId: string;
  readonly caminho: string;
  readonly sha256: string;
  readonly bytes: number;
  readonly enviadoPor: string;
  readonly enviadoEm: string;
};

export type ContratoArquivoLido = Pick<
  ContratoArquivoRegistrado,
  'id' | 'contratoId' | 'caminho' | 'bytes' | 'enviadoEm'
>;

export type HistoricoDoContrato = {
  readonly valores: ReadonlyArray<ContratoValorVersionado>;
  readonly arquivos: ReadonlyArray<ContratoArquivoLido>;
};

export type PdfDoContratoParaEnviar = {
  readonly id: string;
  readonly contratoId: string;
  readonly pdf: Uint8Array;
};
