import { comporPastagemExtra } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarAreaIntegrada } from './guardarAreaIntegrada.ts';

servirFuncao(definirGuardarAreaIntegrada(comporPastagemExtra()));
