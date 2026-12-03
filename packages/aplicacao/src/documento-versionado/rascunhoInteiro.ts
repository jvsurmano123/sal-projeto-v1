import { criarDocumentoVersionado, editarRascunho } from '@central/dominio';
import type { DocumentoGravado, RepositorioDeDocumentosDoAno, RevisaoLida } from './portas.ts';

export type DocumentoDoAno = RevisaoLida & { readonly fazendaId: string; readonly ano: number };

export async function guardarRascunhoInteiro<C>(
  repositorio: RepositorioDeDocumentosDoAno<C>,
  { fazendaId, ano, revisao }: DocumentoDoAno,
  conteudo: C,
): DocumentoGravado<C> {
  const existente = await repositorio.buscar(fazendaId, ano);
  const documento = existente === undefined ? criarDocumentoVersionado(conteudo) : editarRascunho(existente, conteudo);
  return repositorio.guardar(fazendaId, ano, { documento, revisaoEsperada: revisao });
}
