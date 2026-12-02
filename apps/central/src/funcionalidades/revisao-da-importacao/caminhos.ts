import { CAMINHO_DAS_FAZENDAS } from '../casca';

export const CAMINHO_DA_REVISAO = 'revisao-da-importacao';

export function enderecoDaRevisao(fazendaId: string) {
  return `${CAMINHO_DAS_FAZENDAS}/${encodeURIComponent(fazendaId)}/${CAMINHO_DA_REVISAO}`;
}

export function estaNaRevisao(caminho: string) {
  return caminho.replace(/\/+$/, '').endsWith(`/${CAMINHO_DA_REVISAO}`);
}
