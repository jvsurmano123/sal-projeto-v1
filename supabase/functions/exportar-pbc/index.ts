import { comporPbcEmPdf } from '../_compartilhado/adaptadores/pbcDoServidor.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirExportarPbc } from './exportarPbc.ts';

servirFuncao(definirExportarPbc(comporPbcEmPdf()));
