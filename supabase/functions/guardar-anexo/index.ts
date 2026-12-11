import { comporDespesas } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarAnexo } from './guardarAnexo.ts';

servirFuncao(definirGuardarAnexo(comporDespesas()));
