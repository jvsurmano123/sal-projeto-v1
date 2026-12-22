import { RESPOSTAS_DO_ROTEIRO } from '@central/dominio';
import { z } from 'zod';
import { mesmaResposta, type RespostaEmEdicao } from './respostasEmEdicao.ts';

const PREFIXO = 'central.visita.roteiro';

export type RascunhoDaResposta = {
  readonly edicao: RespostaEmEdicao;
  readonly bases: readonly [RespostaEmEdicao, ...RespostaEmEdicao[]];
};
export type RascunhosDoRoteiro = ReadonlyMap<string, RascunhoDaResposta>;
export type SituacaoDoRascunho = 'igual' | 'mudada' | 'sem_mudanca' | 'superada';

const edicao = z.object({
  situacao: z.enum(RESPOSTAS_DO_ROTEIRO).nullable(),
  medidas: z.record(z.string(), z.string()),
  observacao: z.string(),
});
const esquema = z.array(z.tuple([z.string(), z.object({ edicao, bases: z.tuple([edicao], edicao) })]));

export function situacaoDoRascunho(rascunho: RascunhoDaResposta, servidor: RespostaEmEdicao): SituacaoDoRascunho {
  if (mesmaResposta(rascunho.edicao, servidor)) return 'igual';
  if (rascunho.bases.some((base) => mesmaResposta(base, servidor))) return 'mudada';
  return mesmaResposta(rascunho.edicao, rascunho.bases[0]) ? 'sem_mudanca' : 'superada';
}

export function criarGuardaDoRoteiro(visitaId: string, usuarioId: string) {
  const chave = `${PREFIXO}:${usuarioId}:${visitaId}`;
  return {
    ler: (): RascunhosDoRoteiro => {
      try {
        const lidos = esquema.safeParse(JSON.parse(window.localStorage.getItem(chave) ?? '[]'));
        return new Map(lidos.success ? lidos.data : []);
      } catch {
        return new Map();
      }
    },
    guardar: (rascunhos: RascunhosDoRoteiro) => {
      try {
        if (rascunhos.size === 0) window.localStorage.removeItem(chave);
        else window.localStorage.setItem(chave, JSON.stringify([...rascunhos]));
      } catch {
        return;
      }
    },
  };
}
