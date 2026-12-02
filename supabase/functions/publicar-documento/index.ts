import { comporDocumentosDoNucleo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirPublicarDocumento } from './publicarDocumento.ts';

servirFuncao(definirPublicarDocumento(comporDocumentosDoNucleo()));
