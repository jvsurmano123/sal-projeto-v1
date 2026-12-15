import { z } from 'zod';
import { id, inteiro, quantidade, quantidadeOuNula, texto, textoOuNulo, tresNiveis } from './valores.ts';

export const esquemasDaRotina = {
  avaliacao_pasto: z.strictObject({
    pastoId: id,
    condicao: tresNiveis,
    capim: textoOuNulo.optional(),
    alturaCm: quantidadeOuNula,
    infestacao: inteiro,
    tipoInvasoras: textoOuNulo.optional(),
    areaInvasorasPct: quantidadeOuNula.optional(),
    soloExpostoPct: quantidadeOuNula,
    invasoras: textoOuNulo,
    perfilInvasoras: z.enum(['alta', 'media', 'baixa']).nullable(),
    cupins: z.enum(['nenhum', 'pouco', 'muito']),
    erosao: z.enum(['nenhuma', 'pouca', 'muita']),
    cerca: tresNiveis,
    cocho: z.enum(['bom', 'regular', 'ruim']),
    aguada: tresNiveis,
    agricultura: textoOuNulo,
    observacao: textoOuNulo,
  }),
  chuva: z.strictObject({
    retiroId: id,
    leituras: z.array(z.strictObject({ pluviometroId: id, milimetros: quantidade })),
  }),
  vedacao: z.strictObject({
    pastoId: id,
    inicio: z.iso.date(),
    fim: z.iso.date(),
    motivo: z.enum(['vedacao', 'reforma', 'outro']),
    motivoOutro: textoOuNulo.optional(),
    realizado: z.literal(true).optional(),
  }),
  aplicacao_sanitaria: z.strictObject({ itemId: id, loteId: id, cabecas: inteiro }),
  trato_executado: z.strictObject({ operacaoId: id, pastoId: id, areaFeitaHa: quantidade, quantidadeKg: quantidade }),
  acao_feita: z.strictObject({ acaoId: id, observacao: textoOuNulo }),
  acao_comentada: z.strictObject({ acaoId: id, texto }),
};
