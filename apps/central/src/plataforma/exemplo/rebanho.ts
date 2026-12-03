import type { LeitorRebanho } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { COMPRAS_E_VENDAS_DE_EXEMPLO } from './rebanho/compras.ts';
import { DETALHES_DOS_LOTES } from './rebanho/detalhes.ts';
import { CADASTRO_EM_MASSA_DE_EXEMPLO, ENCERRADOS_DE_EXEMPLO } from './rebanho/encerrados.ts';
import { HISTORICOS_DE_EXEMPLO } from './rebanho/historicos.ts';
import { DADOS_DOS_LOTES } from './rebanho/lotes.ts';
import { PROJECAO_DE_EXEMPLO } from './rebanho/projecao.ts';

function emExemplo<T>(conteudo: T) {
  return Promise.resolve(sucesso({ origem: 'exemplo' as const, ['dados']: conteudo }));
}

export const rebanhoDeExemplo: LeitorRebanho = {
  lotes: () => emExemplo(DADOS_DOS_LOTES),
  detalhesDeLote: () => emExemplo(DETALHES_DOS_LOTES),
  projecao: () => emExemplo(PROJECAO_DE_EXEMPLO),
  encerrados: () => emExemplo(ENCERRADOS_DE_EXEMPLO),
  cadastroEmMassa: () => emExemplo(CADASTRO_EM_MASSA_DE_EXEMPLO),
  historicos: () => emExemplo(HISTORICOS_DE_EXEMPLO),
  comprasEVendas: () => emExemplo(COMPRAS_E_VENDAS_DE_EXEMPLO),
};
