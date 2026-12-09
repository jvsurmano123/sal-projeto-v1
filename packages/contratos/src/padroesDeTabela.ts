import { z } from 'zod';

export const TIPOS_DE_PADRAO_DE_TABELA = ['categorias', 'racas', 'causas_morte', 'km_padrao', 'insumos'] as const;

export const esquemaDoTipoDePadraoDeTabela = z.enum(TIPOS_DE_PADRAO_DE_TABELA);

const codigo = z.string().regex(/^[a-z][a-z0-9_]*$/);
const nome = z.string().trim().min(1);

const categoria = z.strictObject({
  codigo,
  nome,
  sexo: z.enum(['macho', 'femea']).nullable(),
  uaReferencia: z.number().positive().nullable(),
  classeTamanhoLote: z.enum(['bezerros', 'garrotes', 'engorda', 'bezerras', 'novilhas_vacas']).nullable(),
  tecnica: z.boolean(),
});

const raca = z.strictObject({ codigo, nome });

const valorDoKm = z.strictObject({ valor: z.number().positive() });

const insumo = z.strictObject({
  codigo,
  nome,
  tipo: z.enum(['nucleo', 'ingrediente', 'pastagem', 'sanidade', 'dieta']),
  prazoEntregaDias: z.number().int().min(0).max(365).nullable(),
});

const causa = z.strictObject({
  codigo,
  nome,
  grupo: z.enum(['doenca', 'intoxicacao', 'nutricional', 'reproducao', 'acidente', 'outros']),
  exigeDescricao: z.boolean().optional(),
});

const semCodigoRepetido = (itens: ReadonlyArray<{ readonly codigo: string }>) =>
  new Set(itens.map((item) => item.codigo)).size === itens.length;

export const esquemaDoConteudoDoPadraoDeTabela = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('categorias'),
    categorias: z.array(categoria).min(1).refine(semCodigoRepetido, { message: 'codigo repetido' }),
  }),
  z.strictObject({
    tipo: z.literal('racas'),
    racas: z.array(raca).min(1).refine(semCodigoRepetido, { message: 'codigo repetido' }),
  }),
  z.strictObject({
    tipo: z.literal('causas_morte'),
    causasMorte: z.array(causa).min(1).refine(semCodigoRepetido, { message: 'codigo repetido' }),
  }),
  z.strictObject({ tipo: z.literal('km_padrao'), km: z.array(valorDoKm).length(1) }),
  z.strictObject({
    tipo: z.literal('insumos'),
    insumos: z.array(insumo).min(1).refine(semCodigoRepetido, { message: 'codigo repetido' }),
  }),
]);

export const esquemaDoPedidoDoPadraoDeTabela = z.strictObject({
  tipo: esquemaDoTipoDePadraoDeTabela,
  conteudo: esquemaDoConteudoDoPadraoDeTabela,
  fuso: z.string().min(1).optional(),
  chaveDePedido: z.string().min(1).max(200).optional(),
});

export const esquemaDaRespostaDoPadraoDeTabela = z.strictObject({
  tipo: esquemaDoTipoDePadraoDeTabela,
  versaoVigente: z.number().int().min(1),
});

export type ConteudoDoPadraoDeTabela = z.infer<typeof esquemaDoConteudoDoPadraoDeTabela>;
export type PedidoDoPadraoDeTabela = z.infer<typeof esquemaDoPedidoDoPadraoDeTabela>;
export type RespostaDoPadraoDeTabela = z.infer<typeof esquemaDaRespostaDoPadraoDeTabela>;
export type TipoDePadraoDeTabela = z.infer<typeof esquemaDoTipoDePadraoDeTabela>;
