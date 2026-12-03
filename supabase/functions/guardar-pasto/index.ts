import { comporCadastroDosPastos } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarPasto } from './guardarPasto.ts';

servirFuncao(definirGuardarPasto(comporCadastroDosPastos()));
