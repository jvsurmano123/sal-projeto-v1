import { comporSugestoes } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirDecidirSugestao } from './decidirSugestao.ts';

servirFuncao(definirDecidirSugestao(comporSugestoes()));
