import { comporChamados } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirResponderChamado } from './responderChamado.ts';

servirFuncao(definirResponderChamado(comporChamados()));
