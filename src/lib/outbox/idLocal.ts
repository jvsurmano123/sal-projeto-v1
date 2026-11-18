/**
 * Defesa em profundidade da issue #42: ids locais (ex.: `nascimento-<chave>`,
 * lote provisório) não são uuid e não existem no servidor. Mandá-los a uma RPC
 * ou insert dá `22P02` e a mensagem crua de SQL. Os executores recusam antes.
 *
 * Importa só `./erros` (nunca o índice `@/lib/outbox`).
 */
import { ErroPermanente } from './erros';

export const CODIGO_ID_LOCAL_INVALIDO = 'ID_LOCAL_INVALIDO';

/**
 * Prefixos de ids que SÓ existem no aparelho (nunca são uuid do servidor):
 * - `nascimento-<chave>`: lote provisório de nascimento em pasto vazio;
 * - `otimista:`: linhas sintéticas de efeito otimista.
 *
 * A guarda recusa só o que é reconhecidamente local (e não "qualquer não-uuid")
 * porque dezenas de testes de fluxo usam ids de fixture como `lote-1` com os
 * executores reais. Em produção os ids do servidor são sempre uuid, então o
 * efeito é o mesmo. Novo id local novo = acrescentar o prefixo aqui.
 */
const PREFIXOS_LOCAIS = ['nascimento-', 'otimista:'];

export function ehIdLocal(valor: unknown): boolean {
  return typeof valor === 'string' && PREFIXOS_LOCAIS.some((p) => valor.startsWith(p));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehUuid(valor: unknown): valor is string {
  return typeof valor === 'string' && UUID.test(valor);
}

/**
 * Lança ErroPermanente se `id` for um id local (ver `ehIdLocal`). Vazio/nulo passa
 * (a validação de obrigatório é de cada executor). `o` completa a frase, ex.: "o lote".
 */
export function exigirIdDeServidor(id: unknown, o: string): void {
  if (!ehIdLocal(id)) return;
  throw new ErroPermanente(
    `Este lançamento aponta para ${o} que ainda não foi enviado ao servidor (identificador local). ` +
      'Descarte o lançamento e refaça depois que o nascimento sincronizar.',
    CODIGO_ID_LOCAL_INVALIDO,
  );
}
