import type { PastoDaTelaDePastagem } from '@central/aplicacao';

export type Grupo = { readonly chave: string; readonly pastos: readonly PastoDaTelaDePastagem[] };

export function agrupar(pastos: readonly PastoDaTelaDePastagem[], chave: (pasto: PastoDaTelaDePastagem) => string) {
  const mapa = new Map<string, PastoDaTelaDePastagem[]>();
  for (const pasto of pastos) {
    mapa.set(chave(pasto), [...(mapa.get(chave(pasto)) ?? []), pasto]);
  }
  return [...mapa.entries()].map(([nome, lista]): Grupo => ({ chave: nome, pastos: lista }));
}

export function somaDeArea(pastos: readonly PastoDaTelaDePastagem[]) {
  return pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
}

export function percentualDeAee(pasto: PastoDaTelaDePastagem) {
  return Math.round((pasto.areaEfetivaHa / pasto.areaHa) * 100);
}

export function mediaDeInfestacao(pastos: readonly PastoDaTelaDePastagem[]) {
  if (pastos.length === 0) return 0;
  return pastos.reduce((soma, pasto) => soma + pasto.nivelDeInfestacao, 0) / pastos.length;
}

export type Gravidade = 'alta' | 'media' | 'baixa';

export function gravidadeDoNivel(nivel: number): Gravidade {
  if (nivel >= 4) return 'alta';
  if (nivel >= 2) return 'media';
  return 'baixa';
}

export const PALAVRA_DA_GRAVIDADE: Record<Gravidade, string> = { alta: '✕ Alta', media: '▲ Média', baixa: '✓ Baixa' };

export const CLASSE_DA_GRAVIDADE: Record<Gravidade, string> = {
  alta: 'text-status-danger',
  media: 'text-status-warning',
  baixa: 'text-status-ok',
};

export const COR_DA_GRAVIDADE: Record<Gravidade, string> = {
  alta: 'bg-status-danger',
  media: 'bg-status-warning',
  baixa: 'bg-status-ok',
};
