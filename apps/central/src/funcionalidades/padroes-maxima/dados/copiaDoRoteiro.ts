import { SIM_OU_NAO } from '@central/dominio';
import { z } from 'zod';
import { ESCOLHAS_DO_ALVO, FORMAS_DA_RESPOSTA, type RoteiroEmEdicao } from './roteiroEmEdicao.ts';

export type CopiaDoRoteiro = { readonly base: string; readonly roteiro: RoteiroEmEdicao };

const PREFIXO = 'central.roteiro-de-visita.nao-salvo';

const esquemaDaPergunta = z.object({
  id: z.string(),
  pergunta: z.string(),
  forma: z.enum(FORMAS_DA_RESPOSTA),
  unidade: z.string(),
  sentido: z.enum(ESCOLHAS_DO_ALVO),
  alvo: z.string(),
  marca: z.string(),
  sugereAcao: z.enum(SIM_OU_NAO),
  fotoObrigatoria: z.enum(SIM_OU_NAO),
  recomendacaoLigada: z.string(),
});

const esquemaDaCopia = z.object({
  base: z.string(),
  roteiro: z.object({
    tiposDeResposta: z.array(z.string()),
    secoes: z.array(z.object({ id: z.string(), titulo: z.string(), perguntas: z.array(esquemaDaPergunta) })),
  }),
});

function chave(autorId: string): string {
  return `${PREFIXO}:${autorId}`;
}

export function lerCopiaDoRoteiro(autorId: string | null): CopiaDoRoteiro | null {
  if (autorId === null) return null;
  try {
    const lida = esquemaDaCopia.safeParse(JSON.parse(globalThis.localStorage.getItem(chave(autorId)) ?? 'null'));
    return lida.success ? lida.data : null;
  } catch {
    return null;
  }
}

export function guardarCopiaDoRoteiro(autorId: string | null, copia: CopiaDoRoteiro): void {
  if (autorId === null) return;
  try {
    globalThis.localStorage.setItem(chave(autorId), JSON.stringify(copia));
  } catch {
    return;
  }
}

export function apagarCopiaDoRoteiro(autorId: string | null): void {
  if (autorId === null) return;
  try {
    globalThis.localStorage.removeItem(chave(autorId));
  } catch {
    return;
  }
}
