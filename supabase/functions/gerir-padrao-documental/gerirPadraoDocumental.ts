import {
  esquemaDoPedidoDoPadraoDocumental,
  type PedidoDoPadraoDocumental,
  type RespostaDoPadraoDocumental,
} from '@central/contratos';
import { criarFuso, falha, sucesso, versaoVigente, type UsuarioParaAutorizar } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type {
  CasosDeUsoDosPadroesDocumentais,
  ServidorDosPadroesDocumentais,
} from '../_compartilhado/padroesDocumentais.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

async function executar(
  pedido: PedidoDoPadraoDocumental,
  usuario: UsuarioParaAutorizar,
  casosDeUso: CasosDeUsoDosPadroesDocumentais,
) {
  if (pedido.acao === 'salvar_rascunho') {
    return casosDeUso.salvarRascunhoDoPadrao({ usuario, conteudo: pedido.conteudo });
  }
  const fuso = criarFuso(pedido.fuso);
  if (!fuso.ok) return falha({ codigo: 'campo_invalido', campo: 'fuso' });
  return casosDeUso.publicarPadraoDocumental({ usuario, tipo: pedido.tipo, fuso: fuso.valor });
}

export function definirGerirPadraoDocumental(
  servidor: ServidorDosPadroesDocumentais,
): DefinicaoDaFuncao<PedidoDoPadraoDocumental, RespostaDoPadraoDocumental> {
  return {
    nome: 'gerir-padrao-documental',
    entrada: esquemaDoPedidoDoPadraoDocumental,
    executar: async (pedido, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const tipo = pedido.acao === 'salvar_rascunho' ? pedido.conteudo.tipo : pedido.tipo;
      const feito = await executar(pedido, autor, servidor.casosDeUsoDoAutor(usuario.id));
      if (!feito.ok) {
        return falha(
          feito.erro.codigo === 'campo_invalido'
            ? falhaNaFuncao('entrada_invalida', { codigo: 'campo_invalido', campo: 'fuso' })
            : falhaDoCasoDeUso(feito.erro),
        );
      }
      return sucesso({
        tipo,
        versaoVigente: versaoVigente(feito.valor)?.numero ?? null,
        baseadoNa: feito.valor.rascunho?.baseadoNa ?? null,
      });
    },
  };
}
