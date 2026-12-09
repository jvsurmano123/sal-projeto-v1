import { comporRelatoriosDoHistorico } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirExportarRelatorio } from './exportarRelatorio.ts';

servirFuncao(definirExportarRelatorio(comporRelatoriosDoHistorico()));
