export {
  criarDocumentoVersionado,
  editarRascunho,
  publicarRascunho,
  versaoVigente,
  versaoVigenteNoDia,
  type DocumentoVersionado,
  type ErroDasVersoesUsadas,
  type ErroDePublicacao,
  type PublicacaoDoDocumento,
  type Rascunho,
  type TipoDePadrao,
  type VersaoDePadraoUsada,
  type VersaoPublicada,
  type VersoesUsadas,
} from './documentoVersionado.ts';
export { DIAS_DO_LINK_DA_ENTREGA, linkAbre, vencimentoDoLink, type SituacaoDoLinkDaEntrega } from './linkDaEntrega.ts';
