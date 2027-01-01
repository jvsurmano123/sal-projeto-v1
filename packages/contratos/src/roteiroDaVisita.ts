import {
  comUmaRespostaPorPergunta,
  PERGUNTA_SEM_TEXTO,
  RESPOSTAS_DO_ROTEIRO,
  type ItemDoRoteiro,
  type VersaoDoRoteiro,
} from '@central/dominio';
import { z } from 'zod';

const TAMANHO_DO_TITULO = 160;
const TAMANHO_DO_TEXTO = 8000;
const ITENS_NO_ROTEIRO = 80;
const MEIA_NOITE_EM_CUIABA = 'T00:00:00-04:00';

const resposta = z.enum(RESPOSTAS_DO_ROTEIRO).nullable();
const observacao = z.string().max(TAMANHO_DO_TEXTO);
const camposDaOrigem = {
  itemId: z.string().min(1),
  fotoRef: z.string().nullable(),
  em: z.iso.datetime({ offset: true }),
};
const origemNoCelular = z.strictObject(camposDaOrigem);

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
});

const itemGravadoPeloCelular = z
  .object({ ...camposDaOrigem, situacao: resposta, observacao: z.string().default('') })
  .transform(({ situacao, observacao: escrita, ...doCelular }): ItemDoRoteiro => ({
    item: PERGUNTA_SEM_TEXTO,
    resposta: situacao,
    observacao: escrita,
    doCelular,
  }));

export const roteiroDoAgendamento = z.array(itemDoEscritorio).max(ITENS_NO_ROTEIRO);
export const roteiroParaSalvar = z.array(z.union([itemDoEscritorio, itemDoCelularParaSalvar])).max(ITENS_NO_ROTEIRO);
export const roteiroDaLinha = z
  .array(z.union([itemDoEscritorio, itemGravadoPeloCelular]))
  .transform(comUmaRespostaPorPergunta);

export function roteiroParaGravar(roteiro: ReadonlyArray<ItemDoRoteiro>): ReadonlyArray<object> {
  return roteiro.map(({ doCelular, item, resposta: situacao, observacao: escrita }) => {
    if (doCelular === undefined) return { item, resposta: situacao, observacao: escrita };
    return { ...doCelular, situacao, ...(escrita === '' ? {} : { observacao: escrita }) };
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
    const vigencia = Date.parse(`${versao.vigente_desde}${MEIA_NOITE_EM_CUIABA}`);
    return [
      {
        valeDesde: Math.max(Date.parse(versao.publicado_em), vigencia),
        perguntas: perguntasDoDocumento(documento?.conteudo),
      },
    ];
  });
}
