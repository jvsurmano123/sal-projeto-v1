import { comporSugestoes } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirEnviarSugestao } from './enviarSugestao.ts';

servirFuncao(definirEnviarSugestao(comporSugestoes()));
