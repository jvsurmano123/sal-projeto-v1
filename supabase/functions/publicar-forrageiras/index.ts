import { comporPadroesMaxima } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirPublicarForrageiras } from './publicarForrageiras.ts';

servirFuncao(definirPublicarForrageiras(comporPadroesMaxima()));
