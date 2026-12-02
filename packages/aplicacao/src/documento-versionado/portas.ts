import type { DocumentoVersionado } from '@central/dominio';

export type RepositorioDeDocumentos<C> = {
  readonly buscar: (fazendaId: string) => Promise<DocumentoVersionado<C> | undefined>;
  readonly guardar: (fazendaId: string, documento: DocumentoVersionado<C>) => Promise<void>;
};

export type RepositorioDeDocumentosDoAno<C> = {
  readonly buscar: (fazendaId: string, ano: number) => Promise<DocumentoVersionado<C> | undefined>;
  readonly guardar: (fazendaId: string, ano: number, documento: DocumentoVersionado<C>) => Promise<void>;
};
