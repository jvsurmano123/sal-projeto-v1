import { falha, linkAbre, sucesso, type Resultado } from '@central/dominio';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { ArquivoAssinadoDaEntrega, CofreDoLinkDaEntrega, LinksDaEntrega } from '../portas.ts';

export type LinkDaEntregaAberto = { readonly url: string; readonly entregaId: string };

export type LinkIndisponivel = { readonly codigo: 'link_indisponivel' };

export type DependenciasDeAbrirLinkDaEntrega = {
  readonly links: LinksDaEntrega;
  readonly arquivo: ArquivoAssinadoDaEntrega;
  readonly cofre: CofreDoLinkDaEntrega;
  readonly relogio: Relogio;
};

const FORMATO_DO_TOKEN = /^[0-9a-f]{64}$/;
const INDISPONIVEL: LinkIndisponivel = { codigo: 'link_indisponivel' };

export function criarAbrirLinkDaEntrega(dependencias: DependenciasDeAbrirLinkDaEntrega) {
  return async function abrirLinkDaEntrega(token: string): Promise<Resultado<LinkDaEntregaAberto, LinkIndisponivel>> {
    const indisponivel = falha(INDISPONIVEL);
    if (!FORMATO_DO_TOKEN.test(token)) return indisponivel;
    const link = await dependencias.links.lerPeloHash(await dependencias.cofre.resumir(token));
    if (link === undefined || !linkAbre(link, dependencias.relogio.agora())) return indisponivel;
    const url = await dependencias.arquivo.assinar(link.caminho);
    await dependencias.links.registrarAbertura(link.linkId);
    return sucesso({ url, entregaId: link.entregaId });
  };
}
