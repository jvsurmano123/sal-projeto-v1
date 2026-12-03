import type { LeitorCadastro } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { CONFIGURACOES_DE_EXEMPLO, CONTRATO_DE_EXEMPLO, IMPORTACAO_DE_EXEMPLO } from './cadastro/demais.ts';
import { ESTRUTURA_DE_EXEMPLO } from './cadastro/estrutura.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const cadastroDeExemplo: LeitorCadastro = {
  estrutura: () => emExemplo(ESTRUTURA_DE_EXEMPLO),
  contrato: () => emExemplo(CONTRATO_DE_EXEMPLO),
  configuracoes: () => emExemplo(CONFIGURACOES_DE_EXEMPLO),
  importacao: () => emExemplo(IMPORTACAO_DE_EXEMPLO),
};
