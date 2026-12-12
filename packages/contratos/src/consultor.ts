import { CATEGORIAS_DA_DESPESA, FUSOS_DO_BRASIL, SITUACOES_DA_DESPESA, TIPOS_DE_PESSOA } from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';

const TAMANHO_DO_NOME = 160;
const TAMANHO_DO_TEXTO = 2000;
const TAMANHO_DA_REFERENCIA = 500;
const FAZENDAS_POR_CLIENTE = 50;
const CABECAS_POR_LOTE = 100_000;
const SOCIOS_POR_CLIENTE = 50;
const LINHAS_DA_COMPOSICAO = 20;

const nome = z.string().trim().min(1).max(TAMANHO_DO_NOME);
const texto = z.string().max(TAMANHO_DO_TEXTO);
const quilometros = decimal(1, 100_000).nullable();
const reais = decimal(2, 1_000_000).nullable();

function pedidoCom<C extends z.ZodType>(comando: C) {
  return z.strictObject({ chave: z.uuid(), id: z.uuid(), comando });
}

const camposDaDespesa = z.strictObject({
  id: z.uuid(),
  dia: z.iso.date(),
  categoria: z.enum(CATEGORIAS_DA_DESPESA),
  km: quilometros,
  valor: reais,
  detalhe: texto,
  fotoRef: z.string().min(1).max(TAMANHO_DA_REFERENCIA).nullable(),
  visitaId: z.uuid().nullable(),
  repassar: z.boolean().optional(),
  semComprovante: z.boolean().optional(),
  motivoSemComprovante: texto.nullable().optional(),
  valorPorKm: z.number().positive().max(1_000_000).nullable().optional(),
  motivoDoAjuste: texto.nullable().optional(),
  valorPadraoPorKm: z.number().positive().max(1_000_000).nullable().optional(),
  partes: z
    .array(
      z.strictObject({
        id: z.uuid().nullable(),
        clienteId: z.uuid(),
        valor: z.number().positive().max(1_000_000),
        repassar: z.boolean(),
      }),
    )
    .max(FAZENDAS_POR_CLIENTE)
    .optional(),
});

export const esquemaDoPedidoDaDespesa = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('lancar'), despesa: camposDaDespesa }),
    z.strictObject({ tipo: z.literal('corrigir'), despesa: camposDaDespesa }),
    z.strictObject({ tipo: z.literal('anular'), motivo: texto }),
  ]),
);

export const esquemaDoPedidoDeEnvioDasDespesas = z.strictObject({ chave: z.uuid(), mes: z.iso.date() });

export const esquemaDoPedidoDaDecisaoDaDespesa = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('aprovar') }),
    z.strictObject({ tipo: z.literal('recusar'), motivo: texto }),
  ]),
);

export const TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64 = 2_796_204;

export const esquemaDeGuardarAnexo = z.strictObject({
  id: z.uuid(),
  donoTipo: z.enum(['despesa', 'chamado']),
  donoId: z.uuid(),
  jpegBase64: z.base64().min(1).max(TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64),
});

export const esquemaDoAnexoGuardado = z.strictObject({
  caminho: z.string().min(1),
  repeticao: z.enum(['primeira_vez', 'ja_guardada']),
});

export const esquemaDoPedidoDoRelatorioDeReembolso = z.strictObject({ competencia: z.iso.date() });

export const esquemaDoPedidoDoExtratoDeDespesas = z.strictObject({
  clienteId: z.uuid(),
  competencia: z.iso.date(),
});

export const esquemaDoPedidoDoDocumentoDeDespesas = z
  .strictObject({
    tipo: z.enum(['reembolso', 'extrato']),
    competencia: z.iso.date(),
    clienteId: z.uuid().optional(),
  })
  .refine((pedido) => pedido.tipo === 'reembolso' || pedido.clienteId !== undefined, {
    message: 'o extrato por cliente exige o cliente',
    path: ['clienteId'],
  });

export const esquemaDaRespostaDoEnvioDasDespesas = z.strictObject({ mes: z.iso.date() });

export const esquemaDaRespostaDaDecisaoDaDespesa = z.strictObject({ id: z.uuid() });

export const esquemaDoDocumentoDeDespesasGerado = z.strictObject({
  documentoId: z.uuid(),
  caminho: z.string().min(1),
  sha256: z.string().length(64),
  bytes: z.number().int().positive(),
  competencia: z.string(),
});

export const esquemaDoDocumentoDeDespesasVazio = z.strictObject({
  itens: z.tuple([]),
  documentoId: z.null(),
});

export const esquemaDaGeracaoDoDocumentoDeDespesas = z.union([
  esquemaDoDocumentoDeDespesasGerado,
  esquemaDoDocumentoDeDespesasVazio,
]);

const itemDoExtratoDeDespesas = z.strictObject({
  data: z.iso.date(),
  visita: z.string(),
  categoria: z.string(),
  valor: z.number(),
  fotoCaminho: z.string().nullable(),
});

export const esquemaDoExtratoDeDespesas = z.strictObject({
  itens: z.array(itemDoExtratoDeDespesas),
  documento: z
    .strictObject({
      documentoId: z.uuid(),
      caminho: z.string().min(1),
      urlAssinada: z.string().min(1),
    })
    .nullable(),
});

export type GuardarAnexo = z.infer<typeof esquemaDeGuardarAnexo>;
export type AnexoGuardadoNaResposta = z.infer<typeof esquemaDoAnexoGuardado>;
export type DocumentoDeDespesasGerado = z.infer<typeof esquemaDoDocumentoDeDespesasGerado>;
export type GeracaoDoDocumentoDeDespesas = z.infer<typeof esquemaDaGeracaoDoDocumentoDeDespesas>;
export type PedidoDoDocumentoDeDespesas = z.infer<typeof esquemaDoPedidoDoDocumentoDeDespesas>;
export type PedidoDeEnvioDasDespesas = z.infer<typeof esquemaDoPedidoDeEnvioDasDespesas>;
export type RespostaDoEnvioDasDespesas = z.infer<typeof esquemaDaRespostaDoEnvioDasDespesas>;
export type PedidoDaDecisaoDaDespesa = z.infer<typeof esquemaDoPedidoDaDecisaoDaDespesa>;
export type RespostaDaDecisaoDaDespesa = z.infer<typeof esquemaDaRespostaDaDecisaoDaDespesa>;
export type PedidoDoExtratoDeDespesas = z.infer<typeof esquemaDoPedidoDoExtratoDeDespesas>;
export type ExtratoDeDespesas = z.infer<typeof esquemaDoExtratoDeDespesas>;
export type ItemDoExtratoDeDespesas = z.infer<typeof itemDoExtratoDeDespesas>;

export const esquemaDoPedidoDoClienteNovo = pedidoCom(
  z.strictObject({
    tipo: z.literal('cadastrar'),
    cliente: z.strictObject({
      id: z.uuid(),
      nome,
      tipoPessoa: z.enum(TIPOS_DE_PESSOA),
      documento: z.string().max(32),
      fazendas: z
        .array(z.strictObject({ fazendaId: z.uuid(), nome, fuso: z.enum(FUSOS_DO_BRASIL) }))
        .max(FAZENDAS_POR_CLIENTE),
      socios: z.array(nome).max(SOCIOS_POR_CLIENTE).default([]),
    }),
  }),
);

export const esquemaDoPedidoDaImplantacao = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({
      tipo: z.literal('criar_retiro'),
      retiro: z.strictObject({ id: z.uuid(), fazendaId: z.uuid(), nome }),
    }),
    z.strictObject({
      tipo: z.literal('criar_lote'),
      lote: z.strictObject({
        id: z.uuid(),
        fazendaId: z.uuid(),
        nome,
        pastoId: z.uuid(),
        categoriaId: z.uuid(),
        cabecas: z.number().int().min(1).max(CABECAS_POR_LOTE),
        composicao: z
          .array(
            z.strictObject({
              categoriaId: z.uuid(),
              cabecas: z.number().int().min(1).max(CABECAS_POR_LOTE),
              era: z.iso.date().nullable(),
              eraEstimada: z.boolean(),
              racaId: z.uuid().nullable(),
            }),
          )
          .min(1)
          .max(LINHAS_DA_COMPOSICAO)
          .optional(),
      }),
    }),
  ]),
);

const comPadrao = <T>(valor: T | null | undefined, padrao: T): T => valor ?? padrao;

export const esquemaDoPedidoDeAbrirFazenda = z.strictObject({ chave: z.uuid(), fazendaId: z.uuid() });

export type PedidoDeAbrirFazenda = z.infer<typeof esquemaDoPedidoDeAbrirFazenda>;

export const esquemaDaFazendaAberta = z.strictObject({
  fazendaId: z.uuid(),
  abertaEm: z.string(),
  abertaPor: z.uuid(),
});

export type FazendaAberta = z.infer<typeof esquemaDaFazendaAberta>;

export const esquemaDoPedidoDoSaldoInicial = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  insumoId: z.uuid(),
  quilos: decimal(3, 10_000_000),
});

export type PedidoDoSaldoInicialDaImplantacao = z.infer<typeof esquemaDoPedidoDoSaldoInicial>;

export const esquemaDoSaldoInicialGravado = z.strictObject({
  fazendaId: z.uuid(),
  insumoId: z.uuid(),
  quilos: z.number(),
  gravadoEm: z.string(),
});

export type SaldoInicialGravadoNaImplantacao = z.infer<typeof esquemaDoSaldoInicialGravado>;

export const esquemaDaLinhaDaDespesa = z
  .object({
    id: z.string(),
    consultor_id: z.string(),
    versao: z.number().int().min(1),
    dia: z.string(),
    categoria: z.enum(CATEGORIAS_DA_DESPESA),
    km: z.number().nullable(),
    valor: z.number().nullable(),
    detalhe: z.string(),
    foto_ref: z.string().nullable(),
    visita_id: z.string().nullable(),
    situacao: z.enum(SITUACOES_DA_DESPESA),
    motivo: z.string().nullable(),
    repassar: z.boolean().nullable().optional(),
    sem_comprovante: z.boolean().nullable().optional(),
    motivo_sem_comprovante: z.string().nullable().optional(),
    valor_por_km: z.number().nullable().optional(),
    motivo_do_ajuste: z.string().nullable().optional(),
    enviada_em: z.string().nullable().optional(),
    decidida_em: z.string().nullable().optional(),
    decidida_por: z.string().nullable().optional(),
  })
  .transform((linha) => ({
    id: linha.id,
    consultorId: linha.consultor_id,
    versao: linha.versao,
    dia: linha.dia,
    categoria: linha.categoria,
    km: linha.km,
    valor: linha.valor,
    detalhe: linha.detalhe,
    fotoRef: linha.foto_ref,
    visitaId: linha.visita_id,
    situacao: linha.situacao,
    motivo: linha.motivo,
    repassar: comPadrao(linha.repassar, true),
    semComprovante: comPadrao(linha.sem_comprovante, false),
    motivoSemComprovante: comPadrao(linha.motivo_sem_comprovante, null),
    valorPorKm: comPadrao(linha.valor_por_km, null),
    motivoDoAjuste: comPadrao(linha.motivo_do_ajuste, null),
    enviadaEm: comPadrao(linha.enviada_em, null),
    decididaEm: comPadrao(linha.decidida_em, null),
    decididaPor: comPadrao(linha.decidida_por, null),
    partes: [],
  }));
