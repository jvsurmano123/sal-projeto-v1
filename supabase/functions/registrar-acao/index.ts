import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarAcao } from './registrarAcao.ts';

servirFuncao(definirRegistrarAcao(comporGestao()));
