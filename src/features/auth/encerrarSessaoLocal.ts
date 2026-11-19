/**
 * Encerramento ÚNICO da sessão neste aparelho (issue #12).
 *
 * Tanto o botão "Sair" (`authService.sair`) quanto o logout forçado (sessão
 * recusada/revogada, `SIGNED_OUT`, refresh token inválido: `useAuth.deslogar`)
 * passam por aqui, para o aparelho nunca ficar com a fila de escrita, os
 * caches e o pacote de campo de quem saiu:
 *
 *  1. congela a outbox (ninguém logado = nada é enviado);
 *  2. apaga os dados locais (`limparDadosLocais`) e aguarda;
 *  3. apaga o usuário local;
 *  4. só então libera um novo login (`aguardarEncerramento`).
 *
 * Chamadas simultâneas (ex.: o `signOut` do botão dispara `SIGNED_OUT`, que
 * também cai aqui) compartilham a mesma limpeza.
 */
import { limparDadosLocais, type ResultadoLimpeza } from '@/lib/limparDadosLocais';
import { definirIdentidadeOutbox } from '@/lib/outbox';
import { apagarUsuarioLocal } from './usuarioLocal';

let emAndamento: Promise<ResultadoLimpeza> | null = null;

export function encerrarSessaoLocal(): Promise<ResultadoLimpeza> {
  if (emAndamento) return emAndamento;

  // Síncrono, antes de qualquer await: a fila para de enviar já.
  try {
    definirIdentidadeOutbox(null);
  } catch (erro) {
    console.warn('[encerrarSessaoLocal] Não foi possível congelar a outbox:', erro);
  }

  const execucao: Promise<ResultadoLimpeza> = (async () => {
    let limpeza: ResultadoLimpeza;
    try {
      limpeza = await limparDadosLocais();
    } catch (erro) {
      console.warn('[encerrarSessaoLocal] Falha ao limpar os dados locais:', erro);
      limpeza = { ok: false, falhas: ['dados-locais'], bloqueados: [] };
    }
    await apagarUsuarioLocal();
    return limpeza;
  })().finally(() => {
    if (emAndamento === execucao) emAndamento = null;
  });
  emAndamento = execucao;
  return execucao;
}

/**
 * Logout AUTOMÁTICO (a sessão sumiu ou não deu para recuperá-la): vai para o
 * login SEM apagar os dados do aparelho.
 *
 * Só o botão "Sair" (`encerrarSessaoLocal`) e a recusa explícita do servidor
 * apagam o aparelho. Aqui fica tudo: fila de lançamentos (outbox), banco local
 * e caches. Só congela a fila (ninguém logado = nada é enviado) e apaga a CÓPIA
 * da sessão (tokens), que já não serve. Quando a MESMA pessoa entra de novo,
 * a fila e os dados voltam; outra pessoa não os enxerga (fila e banco são
 * escopados por usuário/fazenda, #15).
 *
 * Limite conhecido (aparelho compartilhado): os dados de quem teve a sessão
 * suspensa continuam gravados no aparelho, isolados mas não apagados, até essa
 * pessoa voltar e sair pelo botão "Sair".
 */
export async function suspenderSessaoLocal(): Promise<void> {
  try {
    definirIdentidadeOutbox(null);
  } catch (erro) {
    console.warn('[suspenderSessaoLocal] Não foi possível congelar a outbox:', erro);
  }
  await apagarUsuarioLocal();
}

/** Resolve quando não há encerramento em andamento (login novo deve esperar por isto). */
export async function aguardarEncerramento(): Promise<void> {
  while (emAndamento) await emAndamento;
}
