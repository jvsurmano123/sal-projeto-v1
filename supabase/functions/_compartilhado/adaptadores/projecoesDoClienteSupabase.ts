import { falha, sucesso } from '@central/dominio';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { comporDocumentosDoCliente } from './composicaoDosDocumentos.ts';
import { paraJson } from '../paraJson.ts';
import type { ServidorDaProjecaoDoCliente } from '../projecoesDoCliente.ts';
import { falhaNaFuncao } from '../resposta.ts';

export function comporDietaPlanejada(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDaProjecaoDoCliente<number> {
  const { cliente, servidor } = comporDocumentosDoCliente(ambiente);
  return {
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    lerFazenda: servidor.lerFazenda,
    gravar: async (pedido) => {
      const salvo = await cliente.rpc('guardar_dieta_planejada', {
        p_fazenda_id: pedido.fazendaId,
        p_conteudo: paraJson(pedido.conteudo),
        p_autor_id: pedido.autorId,
      });
      if (salvo.error !== null) return falha(falhaNaFuncao('regra', { codigo: 'falha_ao_gravar_dieta' }));
      return sucesso(salvo.data);
    },
  };
}

export function comporGiroDeConfinamento(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDaProjecaoDoCliente<string> {
  const { cliente, servidor } = comporDocumentosDoCliente(ambiente);
  return {
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    lerFazenda: servidor.lerFazenda,
    gravar: async (pedido) => {
      const salvo = await cliente.rpc('guardar_giro_de_confinamento', {
        p_fazenda_id: pedido.fazendaId,
        p_giro: paraJson(pedido.conteudo),
        p_autor_id: pedido.autorId,
      });
      if (salvo.error !== null) return falha(falhaNaFuncao('regra', { codigo: 'falha_ao_gravar_giro' }));
      return sucesso(salvo.data);
    },
  };
}
