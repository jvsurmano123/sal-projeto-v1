import { comporPbcEmPdf } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirExportarPbc } from './exportarPbc.ts';

servirFuncao(definirExportarPbc(comporPbcEmPdf()));
