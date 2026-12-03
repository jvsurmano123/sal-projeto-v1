import { comporLancamentosDoCampo } from '../_compartilhado/composicaoDoCampo.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

servirFuncao(definirRegistrarEventos(comporLancamentosDoCampo()));
