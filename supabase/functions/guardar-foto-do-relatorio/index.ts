import { comporFotosDoRelatorio } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarFotoDoRelatorio } from './guardarFotoDoRelatorio.ts';

servirFuncao(definirGuardarFotoDoRelatorio(comporFotosDoRelatorio()));
