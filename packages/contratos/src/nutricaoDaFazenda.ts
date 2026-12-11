import { z } from 'zod';

const tipoDoSuplemento = z.enum(['mineral', 'proteinado', 'energetico', 'racao']);

const ingrediente = z.strictObject({
  insumoFazendaId: z.uuid(),
  inclusao: z.number().gt(0).max(1),
});

const motivoDaVersao = z.enum(['manual', 'ajuste_fechamento', 'importacao']);

export const esquemaDeSalvarFormula = z.discriminatedUnion('acao', [
  z.strictObject({
    acao: z.literal('criar'),
    fazendaId: z.uuid(),
    suplemento: z.strictObject({
      nome: z.string().trim().min(1),
      tipo: tipoDoSuplemento,
      consumoReferenciaGramas: z.number().int().min(1).max(5000),
    }),
    ingredientes: z.array(ingrediente).min(1),
    lotes: z.array(z.uuid()).min(1),
  }),
  z.strictObject({
    acao: z.literal('versao'),
    fazendaId: z.uuid(),
    suplementoId: z.uuid(),
    ingredientes: z.array(ingrediente).min(1),
    motivo: motivoDaVersao,
    versaoEsperada: z.number().int().min(1),
  }),
  z.strictObject({
    acao: z.literal('lotes'),
    fazendaId: z.uuid(),
    suplementoId: z.uuid(),
    lotes: z.array(z.uuid()).min(1),
  }),
  z.strictObject({ acao: z.literal('excluir'), fazendaId: z.uuid(), suplementoId: z.uuid() }),
  z.strictObject({
    acao: z.literal('sugestao'),
    fazendaId: z.uuid(),
    suplementoId: z.uuid(),
    decisao: z.enum(['aceita', 'recusada']),
    versaoEsperada: z.number().int().min(1),
    sugestao: z.strictObject({
      categoriaId: z.string(),
      suplemento: z.string(),
      nucleoGramasPorCabeca: z.number(),
      nucleoDePct: z.number(),
      nucleoParaPct: z.number(),
      versaoNova: z.number().int().min(1),
      ingredientes: z.array(z.strictObject({ nome: z.string(), deKgPorT: z.number(), paraKgPorT: z.number() })),
    }),
  }),
]);

export const esquemaDaFormulaGravada = z.strictObject({
  suplementoId: z.uuid().nullable(),
  versao: z.number().int().min(0),
});

const categoriaDoFechamento = z.strictObject({
  id: z.string(),
  nome: z.string(),
  suplemento: z.string(),
  cabecas: z.number(),
  alvoGramas: z.number(),
  realGramas: z.number(),
  toleranciaPct: z.number(),
  custoRealCabDia: z.number(),
  custoPlanejadoCabDia: z.number(),
  origemDoCusto: z.enum(['real', 'estimado', 'sem_base']),
  situacao: z.enum(['ok', 'warning', 'danger']),
  lotes: z.array(
    z.strictObject({
      id: z.string(),
      nome: z.string(),
      cabecas: z.number(),
      cocho: z.string(),
      realGramas: z.number(),
      alvoGramas: z.number(),
    }),
  ),
});

export const esquemaDoConteudoDoFechamento = z.strictObject({
  ano: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
  comentario: z.string().nullable(),
  distribuidoKg: z.number(),
  completo: z.enum(['sim', 'nao']),
  situacaoDoTotal: z.enum(['ok', 'warning', 'danger']),
  origemDoCustoDoTotal: z.enum(['real', 'estimado', 'sem_base']),
  categorias: z.array(categoriaDoFechamento),
  sugestao: z
    .strictObject({
      categoriaId: z.string(),
      suplemento: z.string(),
      nucleoGramasPorCabeca: z.number(),
      nucleoDePct: z.number(),
      nucleoParaPct: z.number(),
      versaoNova: z.number().int().min(1),
      ingredientes: z.array(z.strictObject({ nome: z.string(), deKgPorT: z.number(), paraKgPorT: z.number() })),
    })
    .nullable(),
});

export const esquemaDePublicarFechamento = z.strictObject({
  fazendaId: z.uuid(),
  ano: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
  comentario: z.string().trim().min(1).nullable(),
  conteudo: esquemaDoConteudoDoFechamento,
});

export const esquemaDoFechamentoPublicado = z.strictObject({
  versao: z.number().int().min(1),
  vigenteDesde: z.iso.date(),
  recalculo: z.enum(['ok', 'falhou']),
});

export type SalvarFormula = z.infer<typeof esquemaDeSalvarFormula>;
export type FormulaGravada = z.infer<typeof esquemaDaFormulaGravada>;
export type PublicarFechamento = z.infer<typeof esquemaDePublicarFechamento>;
export type FechamentoPublicado = z.infer<typeof esquemaDoFechamentoPublicado>;
export type ConteudoDoFechamento = z.infer<typeof esquemaDoConteudoDoFechamento>;
