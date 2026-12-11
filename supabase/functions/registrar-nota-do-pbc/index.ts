import { comporNotasDoPbc } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarNotaDoPbc } from './registrarNotaDoPbc.ts';

servirFuncao(definirRegistrarNotaDoPbc(comporNotasDoPbc()));
