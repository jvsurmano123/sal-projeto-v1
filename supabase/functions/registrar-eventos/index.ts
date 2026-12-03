import { comporLancamentosDoCampo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

servirFuncao(definirRegistrarEventos(comporLancamentosDoCampo()));
