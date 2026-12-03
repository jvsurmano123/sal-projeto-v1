import type { LeitorEstoque } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { PRECOS_DE_EXEMPLO } from './estoque/precos.ts';
import { PROJECAO_DE_EXEMPLO } from './estoque/projecao.ts';
import { SALDOS_DE_EXEMPLO } from './estoque/saldos.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const estoqueDeExemplo: LeitorEstoque = {
  saldos: () => emExemplo(SALDOS_DE_EXEMPLO),
  projecaoDeInsumos: () => emExemplo(PROJECAO_DE_EXEMPLO),
  tabelaDePrecos: () => emExemplo(PRECOS_DE_EXEMPLO),
};
