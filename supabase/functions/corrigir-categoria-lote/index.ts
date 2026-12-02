import { comporCadastroDoNucleo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirCorrigirCategoriaLote } from './corrigirCategoriaLote.ts';

servirFuncao(definirCorrigirCategoriaLote(comporCadastroDoNucleo()));
