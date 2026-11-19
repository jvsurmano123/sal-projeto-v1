/**
 * Decide se é seguro trocar o app para a versão nova (SW em espera).
 *
 * Atualizar recarrega a página. Com registros esperando envio, a troca AUTOMÁTICA
 * espera (o usuário pode perder o contexto de um envio em andamento). O aviso de
 * versão nova, porém, aparece sempre, e há saída com confirmação e escalonamento
 * por prazo: ver `politicaAtualizacao.ts` (issue #7).
 *
 * Os itens "com problema" (registros que o servidor recusou) NÃO
 * bloqueiam: elas só se resolvem com ação do usuário ou com uma correção no
 * app — e travar a atualização impediria justamente a versão que corrige.
 * Os dados no IndexedDB sobrevivem à troca de versão.
 *
 * Esta função é o critério do modo "livre" (troca sem confirmação).
 */
import { contarPendencias } from './outbox';
import type { SituacaoDaFila } from './politicaAtualizacao';

/**
 * Situação da fila para decidir o aviso (issue #7). Diferente de `podeAtualizar`,
 * não esconde a falha de leitura: devolve `desconhecida`, e a UI continua
 * informando a versão nova com a saída manual (confirmação), em vez de travar.
 */
export async function lerSituacaoDaFila(): Promise<SituacaoDaFila> {
  try {
    const r = await contarPendencias();
    return { tipo: 'contada', aguardando: r.aguardando, emEnvio: r.emEnvio ?? 0 };
  } catch {
    return { tipo: 'desconhecida' };
  }
}

/**
 * `true` quando não há nada esperando envio na outbox (`aguardando`; os itens
 * "com problema" não bloqueiam — ver acima).
 */
export async function podeAtualizar(): Promise<boolean> {
  try {
    return (await contarPendencias()).aguardando === 0;
  } catch {
    // Não deu para contar: na dúvida, não troca (os dados valem mais que a versão).
    return false;
  }
}
