import { comporEquipeMaxima } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirEquipeMaxima } from './gerirEquipeMaxima.ts';

servirFuncao(definirGerirEquipeMaxima(comporEquipeMaxima()));
