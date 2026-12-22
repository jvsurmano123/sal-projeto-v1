import type { DocumentoVersionado, Instante, Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  DocumentoEntregavel,
  EntregaDoRelatorio,
  EntregaDoRelatorioMontado,
  EntregaDoRelatorioNova,
  EntregaFeita,
  EntregaNova,
  EntregaRegistrada,
  FalhaDaEntrega,
  FontesDaEntrega,
  FotoAberta,
  PedidoComComentario,
  PedidoDeEntrega,
  PedidoDeEntregaComChave,
  RelatorioDaEntrega,
  RelatorioDaVisitaNaEntrega,
  RelatorioMontadoNaEntrega,
  ResumoParaEntrega,
  VersaoLidaParaEntrega,
  VisitaLidaParaEntrega,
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

export type ChaveDaVisitaParaEntrega = {
  readonly fazendaId: string;
  readonly visitaId: string;
};

export type LeitorDaVisitaParaEntrega = {
  readonly lerVisita: (chave: ChaveDaVisitaParaEntrega) => Promise<VisitaLidaParaEntrega | undefined>;
};

export type GeradorDoPdfDoRelatorioDaVisita = {
  readonly gerar: (relatorio: RelatorioDaVisitaNaEntrega) => Promise<Uint8Array>;
};

export type ArquivoDosRelatorios = {
  readonly ultima: (visitaId: string) => Promise<EntregaDoRelatorio | undefined>;
  readonly resumir: (pdf: Uint8Array) => Promise<string>;
  readonly registrar: (entrega: EntregaDoRelatorioNova, pdf: Uint8Array) => Promise<EntregaDoRelatorio>;
};

export type LeitorDasFontesDoRelatorio = {
  readonly lerFontes: (chave: ChaveDaVisitaParaEntrega) => Promise<FontesDaEntrega | undefined>;
};

export type FotoParaAbrir = { readonly id: string; readonly caminho: string };

export type FotosDoRelatorio = {
  readonly abrir: (
    chave: ChaveDaVisitaParaEntrega,
    fotos: ReadonlyArray<FotoParaAbrir>,
  ) => Promise<ReadonlyArray<FotoAberta>>;
};

export type CofreDasFotosDoRelatorio = {
  readonly guardar: (
    caminho: string,
    jpeg: Uint8Array,
  ) => Promise<Resultado<'primeira_vez' | 'ja_guardada', FalhaDeConexao>>;
};

export type GeradorDoPdfDoRelatorioMontado = {
  readonly gerar: (relatorio: RelatorioMontadoNaEntrega) => Promise<Uint8Array>;
};

export type EntregaDesatualizada = { readonly codigo: 'registro_desatualizado' };

export type ArquivoDosRelatoriosMontados = {
  readonly ultima: (visitaId: string) => Promise<EntregaDoRelatorio | undefined>;
  readonly registrar: (
    entrega: EntregaDoRelatorioMontado,
    pdf: Uint8Array,
  ) => Promise<Resultado<EntregaDoRelatorio, EntregaDesatualizada>>;
};

export type LinkDaEntregaLido = {
  readonly linkId: string;
  readonly entregaId: string;
  readonly caminho: string;
  readonly venceEm: Instante;
  readonly revogadoEm: Instante | null;
};

export type LinksDaEntrega = {
  readonly lerPeloHash: (tokenHash: string) => Promise<LinkDaEntregaLido | undefined>;
  readonly registrarAbertura: (linkId: string) => Promise<void>;
};

export type ArquivoAssinadoDaEntrega = {
  readonly assinar: (caminho: string) => Promise<string>;
};

export type CofreDoLinkDaEntrega = {
  readonly resumir: (token: string) => Promise<string>;
};

type Pedido<T> = Promise<Resultado<T, FalhaDaEntrega>>;

export type CanalDaEntrega = {
  readonly resumir: (pedido: PedidoDeEntrega) => Pedido<ResumoParaEntrega>;
  readonly verPrevia: (pedido: PedidoComComentario) => Pedido<Uint8Array>;
  readonly entregar: (pedido: PedidoDeEntregaComChave) => Pedido<EntregaFeita>;
  readonly baixar: (caminho: string) => Pedido<Uint8Array>;
};
