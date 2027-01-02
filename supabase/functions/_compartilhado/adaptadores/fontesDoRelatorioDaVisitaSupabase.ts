import type { LeitorDasFontesDoRelatorio } from '@central/aplicacao';
import { esquemaDasFontesDoRelatorio, esquemaDosRoteirosPublicados } from '@central/contratos';
import {
  comPerguntasEscritas,
  ErroInterno,
  type RelatorioLido,
  type RoteiroPublicado,
  type VersaoDoRoteiro,
} from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { lerFazendaDaEntrega } from './leitorDaVersaoParaEntregaSupabase.ts';

const comRoteiros = z.object({ roteiros: esquemaDosRoteirosPublicados });

function versaoComPerguntas({ versaoId, valeDesde, conteudo }: RoteiroPublicado): VersaoDoRoteiro {
  const perguntas = conteudo.secoes.flatMap(({ itens }) => itens.map(({ id, pergunta }) => [id, pergunta] as const));
  return { versaoId, valeDesde, perguntas: new Map(perguntas) };
}

function lerRelatorio(valor: unknown): RelatorioLido {
  const lido = esquemaDasFontesDoRelatorio.safeParse(valor);
  const publicados = comRoteiros.safeParse(valor);
  if (!lido.success || !publicados.success) throw new ErroInterno('fontes do relatório da visita fora do formato');
  const { fontes, entregas } = lido.data;
  const { visita } = fontes;
  const versoes = publicados.data.roteiros.map(versaoComPerguntas);
  const fixada = visita.roteiroVersaoId ?? null;
  if (fixada !== null && !versoes.some(({ versaoId }) => versaoId === fixada))
    throw new ErroInterno('roteiro da visita fora do formato');
  const roteiro = comPerguntasEscritas(visita.roteiro, versoes, fixada);
  return { entregas, fontes: { ...fontes, visita: { ...visita, roteiro } } };
}

export async function lerFontesDoRelatorio(
  cliente: ClienteDoServidor,
  visitaId: string,
): Promise<RelatorioLido | null> {
  const { data, error } = await cliente.rpc('fontes_do_relatorio_da_visita', { p_visita_id: visitaId });
  if (error !== null) throw new ErroInterno(`falha ao ler as fontes do relatório da visita: ${error.code}`);
  return data === null ? null : lerRelatorio(data);
}

export function criarLeitorDasFontesDoRelatorioSupabase(cliente: ClienteDoServidor): LeitorDasFontesDoRelatorio {
  return {
    lerFontes: async ({ fazendaId, visitaId }) => {
      const lido = await lerFontesDoRelatorio(cliente, visitaId);
      if (lido?.fontes.visita.fazendaId !== fazendaId) return undefined;
      return { lido, fazenda: await lerFazendaDaEntrega(cliente, fazendaId) };
    },
  };
}
