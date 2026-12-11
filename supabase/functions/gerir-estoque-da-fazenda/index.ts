import { servirFuncao } from '../_compartilhado/servir.ts';
import { comporEstoqueDaFazenda } from '../_compartilhado/composicao.ts';
import { definirGerirEstoqueDaFazenda } from './gerirEstoqueDaFazenda.ts';

servirFuncao(definirGerirEstoqueDaFazenda(comporEstoqueDaFazenda()));
