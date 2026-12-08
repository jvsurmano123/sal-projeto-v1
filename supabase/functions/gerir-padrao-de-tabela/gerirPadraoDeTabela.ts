import {
  esquemaDaRespostaDoPadraoDeTabela,
  esquemaDoPedidoDoPadraoDeTabela,
  type PedidoDoPadraoDeTabela,
  type RespostaDoPadraoDeTabela,
} from '@central/contratos';
import { sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { publicarPadraoDeTabela, type ServidorDosPadroesDeTabela } from '../_compartilhado/padroesDeTabela.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

export function definirGerirPadraoDeTabela(
  servidor: ServidorDosPadroesDeTabela,
): DefinicaoDaFuncao<PedidoDoPadraoDeTabela, RespostaDoPadraoDeTabela> {
  return {
    nome: 'gerir-padrao-de-tabela',
    entrada: esquemaDoPedidoDoPadraoDeTabela,
    executar: async (pedido, { usuario }) => {
      if (pedido.conteudo.tipo !== pedido.tipo) {
        return { ok: false, falha: falhaNaFuncao('entrada_invalida', { codigo: 'campo_invalido', campo: 'conteudo' }) };
      }
      const feito = await publicarPadraoDeTabela(servidor, {
        usuario,
        tipo: pedido.tipo,
        conteudo: pedido.conteudo,
        fuso: pedido.fuso,
      });
      if (!feito.ok) {
        if (feito.erro.codigo === 'campo_invalido') {
          return { ok: false, falha: falhaNaFuncao('entrada_invalida', { codigo: 'campo_invalido', campo: 'fuso' }) };
        }
        return { ok: false, falha: falhaDoCasoDeUso(feito.erro) };
      }
      return sucesso(esquemaDaRespostaDoPadraoDeTabela.parse({ tipo: pedido.tipo, versaoVigente: feito.valor }));
    },
  };
}
