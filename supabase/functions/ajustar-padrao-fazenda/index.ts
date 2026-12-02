import { comporPadroesMaxima } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirAjustarPadraoFazenda } from './ajustarPadraoFazenda.ts';

servirFuncao(definirAjustarPadraoFazenda(comporPadroesMaxima()));
