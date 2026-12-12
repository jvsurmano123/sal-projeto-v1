import { comporRegioes } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirRegiao } from './gerirRegiao.ts';

servirFuncao(definirGerirRegiao(comporRegioes()));
