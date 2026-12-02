import type { DocumentoVersionado, Resultado } from '@central/dominio';

export const REVISAO_DE_DOCUMENTO_NOVO = 0;

export type RascunhoDesatualizado = {
  readonly codigo: 'rascunho_desatualizado';
  readonly revisaoEsperada: number;
};

export type RevisaoLida = { readonly revisao: number };

export type DocumentoComRevisao<C> = DocumentoVersionado<C> & { readonly revisao: number };

export type GravacaoDoDocumento<C> = {
  readonly documento: DocumentoVersionado<C>;
  readonly revisaoEsperada: number;
};

export type DocumentoGravado<C> = Promise<Resultado<DocumentoComRevisao<C>, RascunhoDesatualizado>>;

export type RepositorioDeDocumentos<C> = {
  readonly buscar: (fazendaId: string) => Promise<DocumentoComRevisao<C> | undefined>;
  readonly guardar: (fazendaId: string, gravacao: GravacaoDoDocumento<C>) => DocumentoGravado<C>;
};

export type RepositorioDeDocumentosDoAno<C> = {
  readonly buscar: (fazendaId: string, ano: number) => Promise<DocumentoComRevisao<C> | undefined>;
  readonly guardar: (fazendaId: string, ano: number, gravacao: GravacaoDoDocumento<C>) => DocumentoGravado<C>;
};
