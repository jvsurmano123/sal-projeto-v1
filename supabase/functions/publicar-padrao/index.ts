import { comporPadroesMaxima } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirPublicarPadrao } from './publicarPadrao.ts';

servirFuncao(definirPublicarPadrao(comporPadroesMaxima()));
