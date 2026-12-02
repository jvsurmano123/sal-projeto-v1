import type { DocumentoEntregavel } from '@central/aplicacao';
import { enderecoDaFazenda } from '../carteira';

export const DOCUMENTOS_ENTREGAVEIS = [
  { aba: 'lotacao', tipo: 'carga_suporte', nome: 'a lotação' },
  { aba: 'planejamento-forrageiro', tipo: 'planejamento_alimentar', nome: 'o planejamento forrageiro' },
  { aba: 'pan', tipo: 'pan', nome: 'o PAN' },
] as const satisfies ReadonlyArray<{ aba: string; tipo: DocumentoEntregavel; nome: string }>;

export type DocumentoDaEntrega = (typeof DOCUMENTOS_ENTREGAVEIS)[number];

export type AbaEntregavel = DocumentoDaEntrega['aba'];

export const TRECHO_DA_ENTREGA = 'entregar';

export function enderecoDaEntrega(fazendaId: string, aba: AbaEntregavel, versao: { numero: number; ano?: number }) {
  const ano = versao.ano === undefined ? '' : `?ano=${String(versao.ano)}`;
  return `${enderecoDaFazenda(fazendaId, aba)}/${TRECHO_DA_ENTREGA}/${String(versao.numero)}${ano}`;
}

export function tituloDaEntrega(documento: DocumentoDaEntrega, versao: { numero: number; ano: number | null }) {
  const ano = versao.ano === null ? '' : ` ${String(versao.ano)}`;
  return `Entregar ${documento.nome}${ano} · v${String(versao.numero)}`;
}
