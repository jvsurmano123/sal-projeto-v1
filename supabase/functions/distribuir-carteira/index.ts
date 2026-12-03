import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirDistribuirCarteira } from './distribuirCarteira.ts';

servirFuncao(definirDistribuirCarteira(comporGestao()));
