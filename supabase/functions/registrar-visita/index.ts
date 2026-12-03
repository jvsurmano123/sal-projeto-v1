import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarVisita } from './registrarVisita.ts';

servirFuncao(definirRegistrarVisita(comporGestao()));
