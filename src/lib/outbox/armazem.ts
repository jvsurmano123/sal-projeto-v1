/**
 * Armazém da outbox: onde os itens ficam guardados no aparelho.
 *
 * O núcleo só conversa com esta interface. Em produção é o Dexie
 * (`armazemDexie.ts`); nos testes, a versão em memória (`armazemMemoria.ts`).
 */
import type { ItemOutbox } from './tipos';

export interface ArmazemOutbox {
  /** Próximo número de `seq`, crescente e único (contador persistido). */
  proximoSeq(): Promise<number>;
  /** Grava o item se o `id` ainda não existir. Devolve `true` se gravou. */
  inserirSeAusente(item: ItemOutbox): Promise<boolean>;
  /**
   * Mescla `mudancas` no item. Campo com valor `undefined` é APAGADO do item
   * (ex.: `{ erro: undefined }` limpa o erro). Item inexistente: não faz nada.
   */
  atualizar(id: string, mudancas: Partial<ItemOutbox>): Promise<void>;
  /** Remove um ou mais itens (ids inexistentes são ignorados). */
  remover(ids: string | string[]): Promise<void>;
  obter(id: string): Promise<ItemOutbox | undefined>;
  /** Todos os itens, em ordem crescente de `seq`. */
  listarPorSeq(): Promise<ItemOutbox[]>;
  contar(): Promise<number>;
  /**
   * Compare-and-swap: mescla `mudancas` no item SOMENTE se ele existe e não
   * está `enviando`, numa operação atômica (leitura + escrita). Duas abas no
   * mesmo armazém nunca intercalam a checagem e a escrita.
   */
  atualizarSeNaoEnviando(id: string, mudancas: Partial<ItemOutbox>): Promise<ResultadoCas>;
  /**
   * Compare-and-swap: remove os itens SOMENTE se nenhum está `enviando`,
   * numa operação atômica. Se algum está, não remove nenhum. Ids inexistentes
   * são ignorados.
   */
  removerSeNenhumEnviando(ids: string[]): Promise<ResultadoCas>;
  getMeta<T>(chave: string): Promise<T | undefined>;
  setMeta<T>(chave: string, valor: T): Promise<void>;
  /**
   * Executa `fn` atomicamente (tudo ou nada). Dentro de `fn` use apenas
   * operações deste armazém — nada de rede ou de outros bancos.
   */
  transacao<T>(fn: () => Promise<T>): Promise<T>;
}

/** Resultado das escritas condicionais (`...SeNaoEnviando`). */
export type ResultadoCas = 'ok' | 'enviando' | 'ausente';

/** Registro da tabela `outbox_meta`. */
export interface RegistroMeta {
  chave: string;
  valor: unknown;
}

/** Chave do contador de `seq` em `outbox_meta`. */
export const CHAVE_SEQ = 'seq';

/** Aplica `mudancas` em `item`, apagando os campos com `undefined`. */
export function mesclarItem(item: ItemOutbox, mudancas: Partial<ItemOutbox>): ItemOutbox {
  const novo: Record<string, unknown> = { ...item };
  for (const [campo, valor] of Object.entries(mudancas)) {
    if (valor === undefined) delete novo[campo];
    else novo[campo] = valor;
  }
  // `id` e `seq` nunca mudam.
  novo.id = item.id;
  novo.seq = item.seq;
  return novo as unknown as ItemOutbox;
}
