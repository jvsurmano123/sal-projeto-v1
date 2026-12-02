import type { CategoriaRevisada, ErroDeCorrigirCategoriaDoLote } from '@central/aplicacao';
import {
  esquemaDeCorrigirCategoriaDoLote,
  type CategoriaCorrigida,
  type CorrigirCategoriaDoLote,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ServidorDoCadastroDoNucleo } from '../_compartilhado/cadastroDoNucleo.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { FalhaNaFuncao } from '../_compartilhado/resposta.ts';

type Pedido = CorrigirCategoriaDoLote & { readonly revisorId: string };

const CODIGOS_DE_LOTE_JA_REVISADO: ReadonlyArray<ErroDeCorrigirCategoriaDoLote['codigo']> = [
  'lote_sem_categoria_a_revisar',
  'revisao_de_categoria_nao_pendente',
];

function naResposta(revisada: CategoriaRevisada): CategoriaCorrigida {
  return {
    fazendaId: revisada.fazendaId,
    loteId: revisada.loteId,
    categoria: revisada.categoria,
    revisorId: revisada.revisorId,
    revisadaEm: new Date(revisada.revisadaEm).toISOString(),
  };
}

function ehOMesmoPedido(revisada: CategoriaRevisada, pedido: Pedido): boolean {
  return (
    revisada.fazendaId === pedido.fazendaId &&
    revisada.loteId === pedido.loteId &&
    revisada.categoria === pedido.categoria &&
    revisada.revisorId === pedido.revisorId
  );
}

async function respostaDaCorrecaoJaAplicada(
  servidor: ServidorDoCadastroDoNucleo,
  pedido: Pedido,
  recusa: ErroDeCorrigirCategoriaDoLote,
): Promise<Resultado<CategoriaCorrigida, FalhaNaFuncao>> {
  if (!CODIGOS_DE_LOTE_JA_REVISADO.includes(recusa.codigo)) return falha(falhaDoCasoDeUso(recusa));
  const aplicada = await servidor.lerCorrecaoPelaChave(pedido.chave);
  if (!aplicada.ok) return falha(falhaDoCasoDeUso(aplicada.erro));
  if (aplicada.valor === null) return falha(falhaDoCasoDeUso(recusa));
  if (!ehOMesmoPedido(aplicada.valor, pedido)) return falha(falhaDoCasoDeUso({ codigo: 'chave_reutilizada' }));
  return sucesso(naResposta(aplicada.valor));
}

export function definirCorrigirCategoriaLote(
  servidor: ServidorDoCadastroDoNucleo,
): DefinicaoDaFuncao<CorrigirCategoriaDoLote, CategoriaCorrigida> {
  return {
    nome: 'corrigir-categoria-lote',
    entrada: esquemaDeCorrigirCategoriaDoLote,
    executar: async ({ chave, ...comando }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const corrigida = await servidor
        .casosDeUsoDoComando(chave)
        .corrigirCategoriaDoLote({ usuario: autor, ...comando });
      if (corrigida.ok) return sucesso(naResposta(corrigida.valor));
      return respostaDaCorrecaoJaAplicada(servidor, { chave, ...comando, revisorId: usuario.id }, corrigida.erro);
    },
  };
}
