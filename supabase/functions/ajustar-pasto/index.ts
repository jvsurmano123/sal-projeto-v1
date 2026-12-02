import { comporCadastroDoNucleo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirAjustarPasto } from './ajustarPasto.ts';

servirFuncao(definirAjustarPasto(comporCadastroDoNucleo()));
