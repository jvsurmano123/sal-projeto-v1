import { comporCadastroDosPastos } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirInativarPastos } from './inativarPastos.ts';

servirFuncao(definirInativarPastos(comporCadastroDosPastos()));
