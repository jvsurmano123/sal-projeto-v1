import type { AberturasDaEntregaDaTelaDeDocumentos, LinkDaEntregaDaTelaDeDocumentos } from '@central/aplicacao';
import { linkAbre, paraInstante } from '@central/dominio';
import { diaCurto, diaNoFuso, horaNoFuso } from '../fazendaDoDono/formatos.ts';

export type LeituraDaEntrega = { readonly entrega_id: string; readonly usuario_id: string; readonly lida_em: string };

export type AberturaDoLink = { readonly entrega_id: string; readonly aberta_em: string };

export type LinkLido = {
  readonly id: string;
  readonly entrega_id: string;
  readonly criado_em: string;
  readonly vence_em: string;
  readonly revogado_em: string | null;
};

type Contexto = { readonly fuso: string; readonly agora: number };

function diaEHoraCurtos(instante: string, fuso: string): string {
  return `${diaCurto(diaNoFuso(instante, fuso))} ${horaNoFuso(instante, fuso)}`;
}

export function aberturasDa(
  entregaId: string,
  lidas: { readonly leituras: ReadonlyArray<LeituraDaEntrega>; readonly aberturas: ReadonlyArray<AberturaDoLink> },
  fuso: string,
): AberturasDaEntregaDaTelaDeDocumentos {
  const instantes = [
    ...lidas.leituras.filter((linha) => linha.entrega_id === entregaId).map((linha) => linha.lida_em),
    ...lidas.aberturas.filter((linha) => linha.entrega_id === entregaId).map((linha) => linha.aberta_em),
  ].toSorted((a, b) => Date.parse(b) - Date.parse(a));
  const ultima = instantes[0];
  return { quantidade: instantes.length, ultima: ultima === undefined ? null : diaEHoraCurtos(ultima, fuso) };
}

export function linkDa(
  entregaId: string,
  links: ReadonlyArray<LinkLido>,
  contexto: Contexto,
): LinkDaEntregaDaTelaDeDocumentos {
  const link = links
    .filter((linha) => linha.entrega_id === entregaId)
    .toSorted((a, b) => Date.parse(b.criado_em) - Date.parse(a.criado_em))[0];
  if (link === undefined) return { situacao: 'sem_link' };
  if (link.revogado_em !== null) return { situacao: 'revogado', linkId: link.id };
  const dia = diaCurto(diaNoFuso(link.vence_em, contexto.fuso));
  const situacao = { venceEm: paraInstante(Date.parse(link.vence_em)), revogadoEm: null };
  if (linkAbre(situacao, paraInstante(contexto.agora))) return { situacao: 'ativo', linkId: link.id, venceEm: dia };
  return { situacao: 'vencido', linkId: link.id, venceuEm: dia };
}
