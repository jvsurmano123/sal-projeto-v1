/**
 * Decide se é seguro trocar o app para a versão nova (SW em espera).
 *
 * Atualizar recarrega a página. Se houver registros criados offline esperando
 * envio, a troca espera: o código novo pode ler as filas de outro jeito, e o
 * usuário perderia o contexto no meio do envio.
 *
 * As listas de falhas (`*_falhas`: registros que o servidor recusou) NÃO
 * bloqueiam: elas só se resolvem com ação do usuário ou com uma correção no
 * app — e travar a atualização impediria justamente a versão que corrige.
 * Os dados no IndexedDB sobrevivem à troca de versão.
 */
import { keys as chavesIdb, get as lerIdb } from 'idb-keyval';
import { getQueueCount } from './offlineQueue';

/** Soma os itens esperando envio: filas `*_queue` do IndexedDB + fila genérica do localStorage. */
async function contarFilasDeEnvio(): Promise<number> {
  let total = 0;
  for (const chave of await chavesIdb()) {
    if (typeof chave !== 'string' || !chave.endsWith('_queue')) continue;
    const valor = await lerIdb(chave);
    if (Array.isArray(valor)) total += valor.length;
  }
  total += await getQueueCount();
  return total;
}

/**
 * `true` quando não há nada esperando envio.
 *
 * TROCAR AQUI quando a outbox expuser um contador único de pendências
 * (deve contar só o que ainda vai ser enviado, sem as falhas).
 */
export async function podeAtualizar(): Promise<boolean> {
  try {
    return (await contarFilasDeEnvio()) === 0;
  } catch {
    // Não deu para contar: na dúvida, não troca (os dados valem mais que a versão).
    return false;
  }
}
