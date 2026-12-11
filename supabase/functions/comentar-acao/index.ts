import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirComentarAcao } from './comentarAcao.ts';

servirFuncao(definirComentarAcao(comporGestao()));
