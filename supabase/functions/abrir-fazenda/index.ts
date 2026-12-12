import { comporConsultor } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirAbrirFazenda } from './abrirFazenda.ts';

servirFuncao(definirAbrirFazenda(comporConsultor()));
