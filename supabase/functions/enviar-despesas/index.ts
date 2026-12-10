import { comporDespesas } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirEnviarDespesas } from './enviarDespesas.ts';

servirFuncao(definirEnviarDespesas(comporDespesas()));
