import type { DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import type { PedidoDePublicacao } from './dados/useFechamentoDoMes.ts';

function comentarioDoPedido(comentario: string): string | null {
  const limpo = comentario.trim();
  return limpo === '' ? null : limpo;
}

export function montarPedidoDePublicacao(
  conteudo: DadosDoFechamentoDaTelaDeNutricao,
  comentario: string,
): PedidoDePublicacao {
  const { ano, mes } = conteudo.mesDoFechamento;
  return {
    ano,
    mes,
    comentario: comentarioDoPedido(comentario),
    conteudo: {
      ano,
      mes,
      comentario: comentarioDoPedido(comentario),
      distribuidoKg: conteudo.distribuidoKg,
      completo: conteudo.completo,
      situacaoDoTotal: conteudo.situacaoDoTotal,
      origemDoCustoDoTotal: conteudo.origemDoCustoDoTotal,
      categorias: conteudo.categorias.map((categoria) => ({
        id: categoria.id,
        nome: categoria.nome,
        suplemento: categoria.suplemento,
        cabecas: categoria.cabecas,
        alvoGramas: categoria.alvoGramas,
        realGramas: categoria.realGramas,
        toleranciaPct: categoria.toleranciaPct,
        custoRealCabDia: categoria.custoRealCabDia,
        custoPlanejadoCabDia: categoria.custoPlanejadoCabDia,
        origemDoCusto: categoria.origemDoCusto,
        situacao: categoria.situacao,
        lotes: categoria.lotes.map((lote) => ({
          id: lote.id,
          nome: lote.nome,
          cabecas: lote.cabecas,
          cocho: lote.cocho,
          realGramas: lote.realGramas,
          alvoGramas: lote.alvoGramas,
        })),
      })),
      sugestao:
        conteudo.sugestao === null
          ? null
          : {
              ...conteudo.sugestao,
              ingredientes: conteudo.sugestao.ingredientes.map((ingrediente) => ({ ...ingrediente })),
            },
    },
  };
}
