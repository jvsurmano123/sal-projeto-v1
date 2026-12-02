import type { DocumentoVersionado } from '@central/dominio';
import type {
  DocumentoEntregavel,
  EntregaNova,
  EntregaRegistrada,
  RelatorioDaEntrega,
  VersaoLidaParaEntrega,
} from './entrega.ts';

export type RepositorioDeDocumentos<C> = {
  readonly buscar: (fazendaId: string) => Promise<DocumentoVersionado<C> | undefined>;
  readonly guardar: (fazendaId: string, documento: DocumentoVersionado<C>) => Promise<void>;
};

export type RepositorioDeDocumentosDoAno<C> = {
  readonly buscar: (fazendaId: string, ano: number) => Promise<DocumentoVersionado<C> | undefined>;
  readonly guardar: (fazendaId: string, ano: number, documento: DocumentoVersionado<C>) => Promise<void>;
};

export type ChaveDaVersaoParaEntrega = {
  readonly fazendaId: string;
  readonly tipo: DocumentoEntregavel;
  readonly ano: number | null;
  readonly numero: number;
};

export type LeitorDaVersaoParaEntrega = {
  readonly lerVersao: (chave: ChaveDaVersaoParaEntrega) => Promise<VersaoLidaParaEntrega | undefined>;
};

export type GeradorDoPdfDaEntrega = {
  readonly gerar: (relatorio: RelatorioDaEntrega) => Promise<Uint8Array>;
};

export type ArquivoDeEntregas = {
  readonly registrar: (entrega: EntregaNova, pdf: Uint8Array) => Promise<EntregaRegistrada>;
};
