import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirEquipeFazenda } from './gerirEquipeFazenda.ts';

servirFuncao(definirGerirEquipeFazenda(comporGestao()));
