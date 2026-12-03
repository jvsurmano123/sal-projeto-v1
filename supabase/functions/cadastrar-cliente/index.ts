import { comporConsultor } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirCadastrarCliente } from './cadastrarCliente.ts';

servirFuncao(definirCadastrarCliente(comporConsultor()));
