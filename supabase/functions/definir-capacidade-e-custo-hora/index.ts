import { comporCapacidadeECustoHora } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirCapacidadeECustoHora } from './definirCapacidadeECustoHora.ts';

servirFuncao(definirCapacidadeECustoHora(comporCapacidadeECustoHora()));
