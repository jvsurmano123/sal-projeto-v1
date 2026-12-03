import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirContrato } from './gerirContrato.ts';

servirFuncao(definirGerirContrato(comporGestao()));
