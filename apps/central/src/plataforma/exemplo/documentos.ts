import type { LeitorDocumentos } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { COFRE_DE_EXEMPLO } from './documentos/cofre.ts';
import { DOSSIE_DE_EXEMPLO, RETROSPECTIVA_DE_EXEMPLO } from './documentos/dossie.ts';
import { ENTREGAS_DE_EXEMPLO } from './documentos/entregas.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const documentosDeExemplo: LeitorDocumentos = {
  entregas: () => emExemplo(ENTREGAS_DE_EXEMPLO),
  cofre: () => emExemplo(COFRE_DE_EXEMPLO),
  dossie: () => emExemplo(DOSSIE_DE_EXEMPLO),
  retrospectiva: () => emExemplo(RETROSPECTIVA_DE_EXEMPLO),
};
