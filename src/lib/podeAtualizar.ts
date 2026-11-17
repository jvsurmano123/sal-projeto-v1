/**
 * Decide se é seguro trocar o app para a versão nova (SW em espera).
 *
 * Atualizar recarrega a página. Se houver registros criados offline esperando
 * envio, a troca espera: o código novo pode ler as filas de outro jeito, e o
 * usuário perderia o contexto no meio do envio.
 *
 * Os itens "com problema" (registros que o servidor recusou) NÃO
 * bloqueiam: elas só se resolvem com ação do usuário ou com uma correção no
 * app — e travar a atualização impediria justamente a versão que corrige.
 * Os dados no IndexedDB sobrevivem à troca de versão.
 */
import { contarPendencias } from './outbox';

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
