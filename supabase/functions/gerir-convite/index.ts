import { comporConvites } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirConvite } from './gerirConvite.ts';

servirFuncao(definirGerirConvite(comporConvites()));
