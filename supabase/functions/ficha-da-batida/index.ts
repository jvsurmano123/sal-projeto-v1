import { comporFichasDoCampo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirFichaDaBatida } from './fichaDaBatida.ts';

servirFuncao(definirFichaDaBatida(comporFichasDoCampo()));
