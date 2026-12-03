import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirResponderAprovacao } from './responderAprovacao.ts';

servirFuncao(definirResponderAprovacao(comporGestao()));
