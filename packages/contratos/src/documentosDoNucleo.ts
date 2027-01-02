import { UNIDADES_DA_DOSE_SANITARIA } from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';

const TAMANHO_MAXIMO_DO_TEXTO = 10_000;
const MESES_DO_ANO = 12;
const MENOR_ANO = 2000;
const MAIOR_ANO = 2100;
const MAIOR_INTEIRO = 2_147_483_647;

export const CATEGORIAS_DO_PAN = [
  'bezerro_mamando',
  'bezerra_mamando',
  'bezerro_desmamado',
  'bezerra_desmamada',
  'garrote',
  'tourinho',
  'novilha',
  'boi_magro',
  'novilha_erada',
  'boi_terminacao',
  'vaca_solteira',
  'vaca_prenhe',
  'vaca_com_cria',
  'primipara',
  'vaca_descarte',
  'touro',
  'touro_descarte',
  'rufiao',
] as const;

const texto = z.string().max(TAMANHO_MAXIMO_DO_TEXTO);
const ano = z.number().int().min(MENOR_ANO).max(MAIOR_ANO);
const mes = z.number().int().min(1).max(MESES_DO_ANO);
const categoria = z.enum(CATEGORIAS_DO_PAN);
const cabecas = z.number().int().min(0).max(MAIOR_INTEIRO);
const numeroDaVersao = z.number().int().min(1).max(MAIOR_INTEIRO);
const revisao = z.number().int().min(0).max(MAIOR_INTEIRO);
const TAMANHO_MAXIMO_DO_NOME = 200;
const LIMITE_DA_DOSE = 100_000_000;
const LIMITE_DA_DOSE_POR_HECTARE = 1_000_000_000;
const LIMITE_DA_AREA = 100_000_000;

function positivo(casas: number, limite: number) {
  return decimal(casas, limite).refine((valor) => valor > 0, { message: 'maior que zero' });
}

export const esquemaDaEpoca = z.enum(['aguas', 'seca']);

export const esquemaDaRecomendacaoDaLotacao = z.strictObject({
  geral: texto,
  porPasto: z.array(z.strictObject({ pastoId: z.uuid(), texto })),
});

export const esquemaDaEntradaDaLotacao = z.strictObject({
  epoca: esquemaDaEpoca,
  recomendacao: esquemaDaRecomendacaoDaLotacao,
});

export const esquemaDaPremissaDoLote = z.strictObject({
  loteId: z.uuid(),
  curva: z.strictObject({ grupo: z.string().min(1), pesoDeVendaEmQuilos: z.number().positive() }).nullable(),
});

export const esquemaDaEntradaDoPlanejamentoForrageiro = z.strictObject({
  premissas: z.array(esquemaDaPremissaDoLote),
  recomendacao: texto,
});

export const esquemaDaCelulaInformadaDoPan = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('suplemento'),
    suplementoId: z.uuid(),
    consumo: z.number().int().positive().exactOptional(),
  }),
  z.strictObject({ tipo: z.literal('sem_suplementacao') }),
  z.strictObject({ tipo: z.literal('vazia') }),
]);

export const esquemaDaAlteracaoDoPan = z.discriminatedUnion('acao', [
  z.strictObject({ acao: z.literal('criar') }),
  z.strictObject({ acao: z.literal('preencher_com_uso_atual') }),
  z.strictObject({
    acao: z.literal('editar_celula'),
    revisao,
    categoria,
    mes,
    celula: esquemaDaCelulaInformadaDoPan,
  }),
  z.strictObject({ acao: z.literal('editar_cabecas'), revisao, categoria, mes, cabecas }),
]);

export const esquemaDaEntradaDoPan = z.strictObject({
  ano,
  celulas: z.array(
    z.strictObject({
      categoria,
      mes,
      cabecas,
      celula: z.discriminatedUnion('tipo', [
        z.strictObject({ tipo: z.literal('suplemento'), suplemento: z.uuid(), consumo: z.number().int().positive() }),
        z.strictObject({ tipo: z.literal('sem_suplementacao') }),
        z.strictObject({ tipo: z.literal('vazia') }),
      ]),
    }),
  ),
  suplementos: z.array(
    z.strictObject({
      suplemento: z.uuid(),
      pesoDoSaco: z.number().positive().nullable(),
      custoPorKg: z.number().min(0).nullable(),
    }),
  ),
});

export const esquemaDaEntradaDoCalendarioSanitario = z.strictObject({
  itens: z.array(
    z.strictObject({
      categoriaId: z.uuid(),
      mes,
      produtoId: z.uuid(),
      dose: positivo(4, LIMITE_DA_DOSE),
      unidadeDose: z.enum(UNIDADES_DA_DOSE_SANITARIA),
      obrigatorio: z.boolean(),
    }),
  ),
});

export const esquemaDaEntradaDosTratos = z.strictObject({
  operacoes: z.array(
    z.strictObject({
      id: z.uuid(),
      nome: z.string().trim().min(1).max(TAMANHO_MAXIMO_DO_NOME),
      insumoId: z.uuid(),
      doseKgHa: positivo(3, LIMITE_DA_DOSE_POR_HECTARE),
      mes,
      pastos: z.array(z.strictObject({ pastoId: z.uuid(), areaHa: positivo(4, LIMITE_DA_AREA) })).min(1),
    }),
  ),
});

export const esquemaDeSalvarRascunhoDoDocumento = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('carga_suporte'),
    fazendaId: z.uuid(),
    revisao,
    epoca: esquemaDaEpoca,
    recomendacao: esquemaDaRecomendacaoDaLotacao,
  }),
  z.strictObject({
    tipo: z.literal('planejamento_alimentar'),
    fazendaId: z.uuid(),
    ano,
    revisao,
    premissas: z.array(esquemaDaPremissaDoLote),
    recomendacao: texto,
  }),
  z.strictObject({ tipo: z.literal('pan'), fazendaId: z.uuid(), ano, alteracao: esquemaDaAlteracaoDoPan }),
  z.strictObject({
    tipo: z.literal('calendario_sanitario'),
    fazendaId: z.uuid(),
    ano,
    revisao,
    ...esquemaDaEntradaDoCalendarioSanitario.shape,
  }),
  z.strictObject({ tipo: z.literal('tratos'), fazendaId: z.uuid(), ano, revisao, ...esquemaDaEntradaDosTratos.shape }),
]);

const versaoEsperada = numeroDaVersao.nullable();

export const esquemaDePublicarDocumento = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('carga_suporte'), fazendaId: z.uuid(), versaoEsperada }),
  z.strictObject({ tipo: z.literal('planejamento_alimentar'), fazendaId: z.uuid(), ano, versaoEsperada }),
  z.strictObject({ tipo: z.literal('pan'), fazendaId: z.uuid(), ano, versaoEsperada }),
  z.strictObject({ tipo: z.literal('calendario_sanitario'), fazendaId: z.uuid(), ano, versaoEsperada }),
  z.strictObject({ tipo: z.literal('tratos'), fazendaId: z.uuid(), ano, versaoEsperada }),
]);

const tipoDoDocumento = z.enum(['carga_suporte', 'planejamento_alimentar', 'pan', 'calendario_sanitario', 'tratos']);

export const esquemaDoRascunhoSalvo = z.strictObject({
  tipo: tipoDoDocumento,
  versaoVigente: numeroDaVersao.nullable(),
  baseadoNa: numeroDaVersao.nullable(),
  revisao,
});

export const esquemaDoDocumentoPublicado = z.strictObject({
  tipo: tipoDoDocumento,
  versao: numeroDaVersao,
  vigenteDesde: z.iso.date(),
});

const modoDaEntrega = z.enum(['previa', 'entrega']);
const comentarioDaEntrega = texto.trim().min(1).nullable();
const pedidoSemVersao = {
  modo: modoDaEntrega,
  comentario: comentarioDaEntrega,
  entregaId: z.uuid().nullable(),
};
const pedidoDaEntrega = { versao: numeroDaVersao, ...pedidoSemVersao };

export const esquemaDeEntregarDocumento = z
  .discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('carga_suporte'), fazendaId: z.uuid(), ...pedidoDaEntrega }),
    z.strictObject({ tipo: z.literal('planejamento_alimentar'), fazendaId: z.uuid(), ano, ...pedidoDaEntrega }),
    z.strictObject({ tipo: z.literal('pan'), fazendaId: z.uuid(), ano, ...pedidoDaEntrega }),
    z.strictObject({ tipo: z.literal('fechamento_consumo'), fazendaId: z.uuid(), ano, ...pedidoDaEntrega }),
    z.strictObject({
      tipo: z.literal('relatorio_visita'),
      fazendaId: z.uuid(),
      visitaId: z.uuid(),
      conferido: z.string().min(1).optional(),
      ...pedidoSemVersao,
    }),
  ])
  .refine((pedido) => pedido.modo === 'previa' || pedido.entregaId !== null, {
    path: ['entregaId'],
    message: 'a entrega precisa da chave gerada no aparelho',
  });

export const esquemaDoDocumentoEntregue = z.discriminatedUnion('modo', [
  z.strictObject({ modo: z.literal('previa'), pdfEmBase64: z.base64() }),
  z.strictObject({
    modo: z.literal('entrega'),
    entregaId: z.uuid(),
    caminho: z.string().min(1),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    bytes: z.number().int().positive(),
    entregueEm: z.iso.datetime(),
  }),
]);

export const esquemaDaEntregaRegistrada = z.object({
  id: z.uuid(),
  fazenda_id: z.uuid(),
  documento_versao_id: z.uuid(),
  arquivo_caminho: z.string().min(1),
  arquivo_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  arquivo_bytes: z.number().int().positive(),
  entregue_por: z.uuid(),
  entregue_em: z.string().min(1),
  comentario_consultor: z.string().nullable(),
});

export const esquemaDaEntregaDoRelatorio = esquemaDaEntregaRegistrada.extend({
  documento_id: z.uuid(),
  numero: numeroDaVersao,
});

export const esquemaDoLinkPeloHash = z.object({
  linkId: z.uuid(),
  entregaId: z.uuid(),
  caminho: z.string().min(1),
  venceEm: z.string().min(1),
  revogadoEm: z.string().min(1).nullable(),
});

export type TipoDoDocumentoDoNucleo = z.infer<typeof tipoDoDocumento>;
export type EntradaDaLotacao = z.infer<typeof esquemaDaEntradaDaLotacao>;
export type EntradaDoPlanejamentoForrageiro = z.infer<typeof esquemaDaEntradaDoPlanejamentoForrageiro>;
export type EntradaDoPan = z.infer<typeof esquemaDaEntradaDoPan>;
export type EntradaDoCalendarioSanitario = z.infer<typeof esquemaDaEntradaDoCalendarioSanitario>;
export type EntradaDosTratos = z.infer<typeof esquemaDaEntradaDosTratos>;
export type SalvarRascunhoDoDocumento = z.infer<typeof esquemaDeSalvarRascunhoDoDocumento>;
export type PublicarDocumento = z.infer<typeof esquemaDePublicarDocumento>;
export type RascunhoSalvo = z.infer<typeof esquemaDoRascunhoSalvo>;
export type DocumentoPublicado = z.infer<typeof esquemaDoDocumentoPublicado>;
export type EntregarDocumento = z.infer<typeof esquemaDeEntregarDocumento>;
export type LinhaDaEntregaRegistrada = z.infer<typeof esquemaDaEntregaRegistrada>;
export type LinhaDaEntregaDoRelatorio = z.infer<typeof esquemaDaEntregaDoRelatorio>;
export type LinkPeloHash = z.infer<typeof esquemaDoLinkPeloHash>;
export type DocumentoEntregueNaResposta = z.infer<typeof esquemaDoDocumentoEntregue>;
