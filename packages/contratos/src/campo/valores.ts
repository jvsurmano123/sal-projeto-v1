import { z } from 'zod';

const TAMANHO_DO_TEXTO = 2000;
const CABECAS_MAXIMAS = 1_000_000;

export const id = z.uuid();
export const idOuNulo = z.uuid().nullable();
export const texto = z.string().max(TAMANHO_DO_TEXTO);
export const textoOuNulo = texto.nullable();
export const inteiro = z.number().int().min(0).max(CABECAS_MAXIMAS);
export const quantidade = z.number().min(0).max(CABECAS_MAXIMAS);
export const quantidadeOuNula = quantidade.nullable();
export const sexo = z.enum(['macho', 'femea']);
export const tresNiveis = z.enum(['boa', 'regular', 'ruim']);
