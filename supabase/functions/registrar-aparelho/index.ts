import { comporLancamentosDoCampo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarAparelho } from './registrarAparelho.ts';

servirFuncao(definirRegistrarAparelho(comporLancamentosDoCampo()));
