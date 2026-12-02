import type { DocumentoVersionado } from '@central/dominio';

export type RepositorioDeDocumentos<C> = {
  readonly buscar: (fazendaId: string) => Promise<DocumentoVersionado<C> | undefined>;
  readonly guardar: (fazendaId: string, documento: DocumentoVersionado<C>) => Promise<void>;
};
