import { z } from 'zod';
import { esquemasDoEstoque } from './payloadsDoEstoque.ts';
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

const antigaDaVersao1 = z.strictObject({
  cochoId: id,
  loteId: id,
  suplemento: id,
  sacos: inteiro,
  sacosDaInstrucao: inteiro.nullable(),
});

const antigaDaVersao2 = z.strictObject({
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

export const distribuicaoDaVersao1 = z.union([esquemasDoEstoque.distribuicao, antigaDaVersao1]);
export const distribuicaoDaVersao2 = z.union([esquemasDoEstoque.distribuicao, antigaDaVersao2]);
