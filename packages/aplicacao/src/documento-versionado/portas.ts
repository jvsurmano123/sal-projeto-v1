import type { DocumentoVersionado, Resultado } from '@central/dominio';
import type {
  DocumentoEntregavel,
  EntregaFeita,
  EntregaNova,
  EntregaRegistrada,
  FalhaDaEntrega,
  PedidoComComentario,
  PedidoDeEntrega,
  PedidoDeEntregaComChave,
  RelatorioDaEntrega,
  ResumoParaEntrega,
  VersaoLidaParaEntrega,
} from './entrega.ts';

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
  readonly buscar: (chave: Pick<EntregaNova, 'fazendaId' | 'id'>) => Promise<EntregaRegistrada | undefined>;
  readonly registrar: (entrega: EntregaNova, pdf: Uint8Array) => Promise<EntregaRegistrada>;
};

type Pedido<T> = Promise<Resultado<T, FalhaDaEntrega>>;

export type CanalDaEntrega = {
  readonly resumir: (pedido: PedidoDeEntrega) => Pedido<ResumoParaEntrega>;
  readonly verPrevia: (pedido: PedidoComComentario) => Pedido<Uint8Array>;
  readonly entregar: (pedido: PedidoDeEntregaComChave) => Pedido<EntregaFeita>;
  readonly baixar: (caminho: string) => Pedido<Uint8Array>;
};
