import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirResponderSatisfacao } from './responderSatisfacao.ts';

servirFuncao(definirResponderSatisfacao(comporGestao()));
