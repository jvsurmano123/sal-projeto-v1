import { z } from 'zod';
import { id, inteiro, textoOuNulo } from './valores.ts';

const local = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precisaoEmMetros: z.number().min(0),
});

const problemaNoCocho = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('cocho_ruim') }),
  z.strictObject({ tipo: z.literal('reservatorio'), sacosAntes: inteiro, sacosColocados: inteiro }),
]);

export const distribuicaoDaVersao1 = z.strictObject({
  cochoId: id,
  loteId: id,
  suplemento: id,
  sacos: inteiro,
  sacosDaInstrucao: inteiro.nullable(),
});

export const distribuicaoDaVersao2 = z.strictObject({
  cochoId: id,
  loteId: id,
  suplemento: id,
  sacos: inteiro,
  sacosDaInstrucao: inteiro.nullable(),
  modo: z.enum(['hoje', 'retroativo']),
  detalhes: z.strictObject({
    problemas: z.array(problemaNoCocho),
    observacao: textoOuNulo,
    local: local.nullable(),
  }),
});
