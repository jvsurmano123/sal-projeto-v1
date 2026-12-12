import { comporConsultor } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGravarSaldoInicial } from './gravarSaldoInicial.ts';

servirFuncao(definirGravarSaldoInicial(comporConsultor()));
