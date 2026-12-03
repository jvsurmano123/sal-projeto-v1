import { comporFotosDoCampo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarFoto } from './guardarFoto.ts';

servirFuncao(definirGuardarFoto(comporFotosDoCampo()));
