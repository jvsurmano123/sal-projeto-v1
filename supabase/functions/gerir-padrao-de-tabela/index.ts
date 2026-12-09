import { comporPadroesDeTabela } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirPadraoDeTabela } from './gerirPadraoDeTabela.ts';

servirFuncao(definirGerirPadraoDeTabela(comporPadroesDeTabela()));
