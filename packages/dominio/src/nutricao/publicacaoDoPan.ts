import type { DiaDaFazenda } from '../compartilhado/datas';
import type { Resultado } from '../compartilhado/resultado';
import {
  publicarRascunho,
  type DocumentoVersionado,
  type ErroDePublicacao,
  type VersaoDePadraoUsada,
} from '../documento-versionado/documentoVersionado';
import { validarPublicacaoDoPan, VERSAO_REGRA_DO_PAN, type ErroDePublicacaoDoPan, type VersaoDoPan } from './pan';

export type DocumentoDoPan = DocumentoVersionado<VersaoDoPan>;

export type PublicacaoDoPan = {
  readonly dia: DiaDaFazenda;
  readonly padroes: ReadonlyArray<VersaoDePadraoUsada>;
};

export function publicarPan(
  documento: DocumentoDoPan,
  { dia, padroes }: PublicacaoDoPan,
): Resultado<DocumentoDoPan, ErroDePublicacao<ErroDePublicacaoDoPan>> {
  return publicarRascunho(documento, {
    dia,
    versoesUsadas: { padroes, regra: VERSAO_REGRA_DO_PAN },
    validar: validarPublicacaoDoPan,
  });
}
