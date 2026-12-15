import { z } from 'zod';
import { id, idOuNulo, inteiro, quantidade, texto, textoOuNulo } from './valores.ts';

const itens = z.array(z.strictObject({ insumoId: id, quilos: quantidade }));

const local = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precisaoEmMetros: z.number().min(0),
});

export const esquemasDoEstoque = {
  distribuicao: z.strictObject({
    cochoId: id,
    loteId: id,
    suplementoId: id,
    sacos: inteiro,
    instrucaoSacos: inteiro.nullable(),
    modo: z.enum(['hoje', 'retroativo']),
    detalhes: z.strictObject({
      cochoRuim: z.boolean(),
      reservatorio: z.strictObject({ sacosAntes: inteiro, sacosColocados: inteiro }).nullable(),
      observacao: textoOuNulo,
      local: local.nullable(),
    }),
    corrigeLancamentoId: id.optional(),
  }),
  batida: z.strictObject({
    suplementoId: id,
    formulaVersaoId: id,
    sacos: inteiro,
    extras: itens,
    observacao: textoOuNulo,
  }),
  estoque_entrada: z.strictObject({
    insumoId: id,
    embalagemId: idOuNulo,
    embalagens: quantidade,
    observacao: textoOuNulo,
  }),
  estoque_baixa: z.strictObject({ itens, motivo: texto }),
  estoque_ajuste: z.strictObject({
    insumoId: id,
    quilosContados: quantidade,
    saldoNaContagem: quantidade,
    motivo: texto,
  }),
};
