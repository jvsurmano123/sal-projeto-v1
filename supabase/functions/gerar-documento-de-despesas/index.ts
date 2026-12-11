import { comporDespesas } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerarDocumentoDeDespesas } from './gerarDocumentoDeDespesas.ts';

servirFuncao(definirGerarDocumentoDeDespesas(comporDespesas()));
