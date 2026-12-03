import { comporPadroesMaxima } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirEditarForrageiras } from './editarForrageiras.ts';

servirFuncao(definirEditarForrageiras(comporPadroesMaxima()));
