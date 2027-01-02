import {
  comUmaRespostaPorPergunta,
  ORIGENS_DA_RESPOSTA,
  PERGUNTA_SEM_TEXTO,
  RESPOSTAS_DO_ROTEIRO,
  type ItemDoRoteiro,
  type VersaoDoRoteiro,
} from '@central/dominio';
import { z } from 'zod';
import { medidasGravadas, medidasParaGravar } from './medidaDoRoteiro.ts';
import { valeDesdeQuando } from './roteirosPublicados.ts';

const TAMANHO_DO_TITULO = 160;
const TAMANHO_DO_TEXTO = 8000;
const ITENS_NO_ROTEIRO = 80;
const RESPOSTAS_POR_PEDIDO = 300;

const resposta = z.enum(RESPOSTAS_DO_ROTEIRO).nullable();
const observacao = z.string().max(TAMANHO_DO_TEXTO);
const camposDaOrigem = {
  itemId: z.string().min(1),
  fotoRef: z.string().nullable(),
  em: z.iso.datetime({ offset: true }),
  recebidoEm: z.iso.datetime({ offset: true }).optional(),
  origem: z.enum(ORIGENS_DA_RESPOSTA).optional(),
};
const origemNoCelular = z.strictObject(camposDaOrigem);
const contaDasFotos = {
  quantidadeDeFotos: z.number().int().min(0).optional(),
  fotosDescartadas: z.number().int().min(0).optional(),
};

const itemDoEscritorio = z.strictObject({
  item: z.string().trim().min(1).max(TAMANHO_DO_TITULO),
  resposta,
  observacao,
});

const itemDoCelularParaSalvar = z.strictObject({
  item: z.string().min(1).max(TAMANHO_DO_TEXTO),
  resposta,
  observacao,
  doCelular: origemNoCelular,
  observacaoLimpa: z.literal(true).optional(),
  medidas: medidasParaGravar.optional(),
  ...contaDasFotos,
});

const itemGravadoPeloCelular = z
  .object({
    ...camposDaOrigem,
    situacao: resposta,
    observacao: z.string().optional(),
    medidas: medidasGravadas.optional(),
    ...contaDasFotos,
  })
  .transform(
    ({ situacao, observacao: escrita, medidas, quantidadeDeFotos, fotosDescartadas, ...doCelular }): ItemDoRoteiro => ({
      item: PERGUNTA_SEM_TEXTO,
      resposta: situacao,
      observacao: escrita ?? '',
      ...(escrita === '' ? { observacaoLimpa: true } : {}),
      ...(medidas === undefined ? {} : { medidas }),
      ...(quantidadeDeFotos === undefined ? {} : { quantidadeDeFotos }),
      ...(fotosDescartadas === undefined ? {} : { fotosDescartadas }),
      doCelular,
    }),
  );

export const respostasNoComputador = z
  .array(
    z.strictObject({
      itemId: z.string().min(1),
      situacao: z.enum(RESPOSTAS_DO_ROTEIRO),
      medidas: medidasParaGravar,
      observacao,
    }),
  )
  .min(1)
  .max(RESPOSTAS_POR_PEDIDO);

export const roteiroDoAgendamento = z.array(itemDoEscritorio).max(ITENS_NO_ROTEIRO);
export const roteiroParaSalvar = z.array(z.union([itemDoEscritorio, itemDoCelularParaSalvar])).max(ITENS_NO_ROTEIRO);
export const roteiroDaLinha = z
  .array(z.union([itemDoEscritorio, itemGravadoPeloCelular]))
  .transform(comUmaRespostaPorPergunta);

export function roteiroParaGravar(roteiro: ReadonlyArray<ItemDoRoteiro>): ReadonlyArray<object> {
  return roteiro.map(({ doCelular, item, resposta: situacao, observacao: escrita, observacaoLimpa, ...medido }) => {
    if (doCelular === undefined) return { item, resposta: situacao, observacao: escrita };
    const semObservacao = escrita === '' && observacaoLimpa !== true;
    return { ...doCelular, situacao, ...medido, ...(semObservacao ? {} : { observacao: escrita }) };
  });
}

type LinhaDaVersao = {
  readonly id: string;
  readonly publicado_em: string | null;
  readonly vigente_desde: string | null;
};
type LinhaDoDocumento = { readonly padrao_versao_id: string; readonly conteudo: unknown };

const perguntasPublicadas = z.object({
  tipo: z.literal('roteiro_visita'),
  secoes: z.array(z.object({ itens: z.array(z.object({ id: z.string(), pergunta: z.string() })) })),
});

function perguntasDoDocumento(conteudo: unknown): ReadonlyMap<string, string> {
  const lido = perguntasPublicadas.safeParse(conteudo);
  if (!lido.success) return new Map();
  return new Map(lido.data.secoes.flatMap(({ itens }) => itens.map(({ id, pergunta }) => [id, pergunta])));
}

export function versoesDoRoteiro(
  versoes: ReadonlyArray<LinhaDaVersao>,
  documentos: ReadonlyArray<LinhaDoDocumento>,
): ReadonlyArray<VersaoDoRoteiro> {
  return versoes.flatMap((versao) => {
    if (versao.publicado_em === null || versao.vigente_desde === null) return [];
    const documento = documentos.find(({ padrao_versao_id }) => padrao_versao_id === versao.id);
    return [
      {
        versaoId: versao.id,
        valeDesde: valeDesdeQuando(versao.publicado_em, versao.vigente_desde),
        perguntas: perguntasDoDocumento(documento?.conteudo),
      },
    ];
  });
}
