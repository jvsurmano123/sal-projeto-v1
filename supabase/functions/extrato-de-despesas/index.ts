import { comporDespesas } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirExtratoDeDespesas } from './extratoDeDespesas.ts';

servirFuncao(definirExtratoDeDespesas(comporDespesas()));
