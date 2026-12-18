import type { FerramentaDaFuncao } from './ferramentaDaFuncao.ts';
import { FERRAMENTAS_DA_FAZENDA } from './ferramentasDaFazenda.ts';
import { FERRAMENTAS_DA_GESTAO } from './ferramentasDaGestao.ts';
import { FERRAMENTAS_DE_CONTAS_E_ARQUIVOS } from './ferramentasDeContasEArquivos.ts';
import { FERRAMENTAS_DO_CAMPO } from './ferramentasDoCampo.ts';
import { FERRAMENTAS_DO_CONSULTOR } from './ferramentasDoConsultor.ts';

export const FUNCOES_DO_MCP: ReadonlyArray<FerramentaDaFuncao> = [
  ...FERRAMENTAS_DA_FAZENDA,
  ...FERRAMENTAS_DO_CAMPO,
  ...FERRAMENTAS_DO_CONSULTOR,
  ...FERRAMENTAS_DA_GESTAO,
  ...FERRAMENTAS_DE_CONTAS_E_ARQUIVOS,
];
