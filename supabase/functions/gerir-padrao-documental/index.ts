import { comporPadroesDocumentais } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirPadraoDocumental } from './gerirPadraoDocumental.ts';

servirFuncao(definirGerirPadraoDocumental(comporPadroesDocumentais()));
