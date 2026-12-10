import {
  criarAbrirLinkDaEntrega,
  type ArquivoAssinadoDaEntrega,
  type CofreDoLinkDaEntrega,
  type LinkDaEntregaLido,
  type LinksDaEntrega,
} from '@central/aplicacao';
import { esquemaDoLinkPeloHash } from '@central/contratos';
import { ErroInterno, paraInstante } from '@central/dominio';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { BUCKET_DAS_ENTREGAS, resumoSha256 } from './arquivoDeEntregasSupabase.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { relogioDoServidor } from './relogio.ts';

export const SEGUNDOS_DA_URL_ASSINADA = 300;

export const cofreDoLinkDaEntrega = {
  resumir: (token: string) => resumoSha256(new TextEncoder().encode(token)),
} satisfies CofreDoLinkDaEntrega;

function lerLink(linha: unknown): LinkDaEntregaLido {
  const lido = esquemaDoLinkPeloHash.safeParse(linha);
  if (!lido.success) throw new ErroInterno('link da entrega fora do formato');
  const { data } = lido;
  return {
    linkId: data.linkId,
    entregaId: data.entregaId,
    caminho: data.caminho,
    venceEm: paraInstante(Date.parse(data.venceEm)),
    revogadoEm: data.revogadoEm === null ? null : paraInstante(Date.parse(data.revogadoEm)),
  };
}

export function criarLinksDaEntregaSupabase(cliente: ClienteDoServidor): LinksDaEntrega {
  return {
    lerPeloHash: async (tokenHash) => {
      const lido = await cliente.rpc('link_pelo_hash', { p_token_hash: tokenHash });
      if (lido.error !== null) throw new ErroInterno(`falha ao ler o link da entrega: ${lido.error.code}`);
      return lido.data === null ? undefined : lerLink(lido.data);
    },
    registrarAbertura: async (linkId) => {
      const gravado = await cliente.rpc('registrar_abertura_do_link', { p_link_id: linkId });
      if (gravado.error !== null) throw new ErroInterno(`falha ao registrar a abertura: ${gravado.error.code}`);
    },
  };
}

export function criarArquivoAssinadoDaEntregaSupabase(cliente: ClienteDoServidor): ArquivoAssinadoDaEntrega {
  return {
    assinar: async (caminho) => {
      const assinado = await cliente.storage
        .from(BUCKET_DAS_ENTREGAS)
        .createSignedUrl(caminho, SEGUNDOS_DA_URL_ASSINADA);
      if (assinado.error !== null) throw new ErroInterno('falha ao assinar a URL do PDF da entrega');
      return assinado.data.signedUrl;
    },
  };
}

export function comporAbrirEntrega(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()) {
  const cliente = criarClienteDoServidor(ambiente);
  return criarAbrirLinkDaEntrega({
    links: criarLinksDaEntregaSupabase(cliente),
    arquivo: criarArquivoAssinadoDaEntregaSupabase(cliente),
    cofre: cofreDoLinkDaEntrega,
    relogio: relogioDoServidor,
  });
}
