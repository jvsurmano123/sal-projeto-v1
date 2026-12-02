import { comporPadroesMaxima } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirEditarPadrao } from './editarPadrao.ts';

servirFuncao(definirEditarPadrao(comporPadroesMaxima()));
