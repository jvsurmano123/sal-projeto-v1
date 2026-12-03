import { comporRevisaoDaImportacao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirConcluirRevisaoImportacao } from './concluirRevisaoImportacao.ts';

servirFuncao(definirConcluirRevisaoImportacao(comporRevisaoDaImportacao()));
