import { esquemaDePublicarFechamento, type FechamentoPublicado, type PublicarFechamento } from '@central/contratos';
import { autorizar, falha, paraDiaDaFazenda, sucesso, type Fuso, type Instante } from '@central/dominio';
import type { ServidorDoFechamento } from '../_compartilhado/fechamento.ts';
import type { ContextoDaRequisicao, DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';

function mesCorrente(agora: Instante, fuso: Fuso): { readonly ano: number; readonly mes: number } {
  const dia = paraDiaDaFazenda(agora, fuso);
  return { ano: Number(dia.slice(0, 4)), mes: Number(dia.slice(5, 7)) };
}

function ehFuturo(pedido: PublicarFechamento, corrente: { readonly ano: number; readonly mes: number }): boolean {
  return pedido.ano * 12 + pedido.mes > corrente.ano * 12 + corrente.mes;
}

async function recalcular(
  servidor: ServidorDoFechamento,
  fazendaId: string,
  log: ContextoDaRequisicao['log'],
): Promise<'ok' | 'falhou'> {
  const recalculado = await servidor.recalcularDerivados(fazendaId);
  if (recalculado.ok) return 'ok';
  log.com({ fazendaId }).avisar(`o recálculo dos derivados falhou: ${recalculado.erro.codigo}`);
  return 'falhou';
}

async function recusaDaPublicacao(
  servidor: ServidorDoFechamento,
  pedido: PublicarFechamento,
  usuarioId: string,
): Promise<FalhaNaFuncao | undefined> {
  const [autor, fazenda] = await Promise.all([
    servidor.lerUsuarioParaAutorizar(usuarioId),
    servidor.lerFazenda(pedido.fazendaId),
  ]);
  if (fazenda === undefined) return falhaNaFuncao('sem_permissao', { codigo: 'sem_vinculo_com_a_fazenda' });
  const permitido = autorizar(autor, { tipo: 'publicar_fechamento' }, { id: pedido.fazendaId });
  if (!permitido.ok) return falhaNaFuncao('sem_permissao', { codigo: permitido.erro.codigo });
  if (ehFuturo(pedido, mesCorrente(servidor.relogio.agora(), fazenda.fuso))) {
    return falhaNaFuncao('regra', { codigo: 'mes_no_futuro' });
  }
  return undefined;
}

export function definirPublicarFechamento(
  servidor: ServidorDoFechamento,
): DefinicaoDaFuncao<PublicarFechamento, FechamentoPublicado> {
  return {
    nome: 'publicar-fechamento',
    entrada: esquemaDePublicarFechamento,
    executar: async (pedido, { usuario, log }) => {
      const recusa = await recusaDaPublicacao(servidor, pedido, usuario.id);
      if (recusa !== undefined) return falha(recusa);
      const publicado = await servidor.fechamentos.publicar({
        fazendaId: pedido.fazendaId,
        conteudo: { ...pedido.conteudo, comentario: pedido.comentario },
        autorId: usuario.id,
      });
      if (!publicado.ok) return publicado;
      log
        .com({ fazendaId: pedido.fazendaId })
        .informar(
          `fechamento de ${String(pedido.mes)}/${String(pedido.ano)} publicado na versão ${String(publicado.valor.versao)}`,
        );
      const recalculo = await recalcular(servidor, pedido.fazendaId, log);
      return sucesso({ versao: publicado.valor.versao, vigenteDesde: publicado.valor.vigenteDesde, recalculo });
    },
  };
}

export type { FalhaNaFuncao };
