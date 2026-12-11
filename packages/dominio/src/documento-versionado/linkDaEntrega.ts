import { paraInstante, type Instante } from '../compartilhado/datas.ts';

export const DIAS_DO_LINK_DA_ENTREGA = 30;

const MS_DO_DIA = 86_400_000;

export type SituacaoDoLinkDaEntrega = {
  readonly venceEm: Instante;
  readonly revogadoEm: Instante | null;
};

export function vencimentoDoLink(agora: Instante): Instante {
  return paraInstante(agora + DIAS_DO_LINK_DA_ENTREGA * MS_DO_DIA);
}

export function linkAbre(link: SituacaoDoLinkDaEntrega, agora: Instante): boolean {
  return link.revogadoEm === null && agora < link.venceEm;
}
