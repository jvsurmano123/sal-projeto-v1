import { comporDespesas } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirDecidirDespesa } from './decidirDespesa.ts';

servirFuncao(definirDecidirDespesa(comporDespesas()));
