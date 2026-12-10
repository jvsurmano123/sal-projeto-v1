import { comporPdfDosContratos } from '../_compartilhado/adaptadores/pdfDosContratosDoServidor.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarPdfDoContrato } from './guardarPdfDoContrato.ts';

servirFuncao(definirGuardarPdfDoContrato(comporPdfDosContratos()));
