import type { LeitorRotina } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { DISTRIBUICOES_DE_EXEMPLO } from './rotina/distribuicoes.ts';
import { REVISOES_DE_EXEMPLO, SUGESTOES_DE_EXEMPLO } from './rotina/revisoes.ts';
import { ACOES_DE_EXEMPLO, ALERTAS_DE_EXEMPLO, VISITAS_DE_EXEMPLO } from './rotina/visoes.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const rotinaDeExemplo: LeitorRotina = {
  visitas: () => emExemplo(VISITAS_DE_EXEMPLO),
  acoes: () => emExemplo(ACOES_DE_EXEMPLO),
  alertas: () => emExemplo(ALERTAS_DE_EXEMPLO),
  revisoes: () => emExemplo(REVISOES_DE_EXEMPLO),
  sugestoes: () => emExemplo(SUGESTOES_DE_EXEMPLO),
  distribuicoes: () => emExemplo(DISTRIBUICOES_DE_EXEMPLO),
};
