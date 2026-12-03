import { comporLancamentosDoCampo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirDecidirLancamento } from './decidirLancamento.ts';

servirFuncao(definirDecidirLancamento(comporLancamentosDoCampo()));
