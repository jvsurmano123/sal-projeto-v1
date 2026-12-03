import type { LeitorPlanos } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { CALENDARIO_SANITARIO_DE_EXEMPLO } from './planos/calendario.ts';
import { METAS_DE_EXEMPLO } from './planos/metas.ts';
import { PLANO_TATICO_DE_EXEMPLO } from './planos/planoTatico.ts';

export const planosDeExemplo: LeitorPlanos = {
  planoTatico: () => Promise.resolve(sucesso({ origem: 'exemplo', conteudo: PLANO_TATICO_DE_EXEMPLO })),
  calendarioSanitario: () => Promise.resolve(sucesso({ origem: 'exemplo', conteudo: CALENDARIO_SANITARIO_DE_EXEMPLO })),
  metas: () => Promise.resolve(sucesso({ origem: 'exemplo', conteudo: METAS_DE_EXEMPLO })),
};
