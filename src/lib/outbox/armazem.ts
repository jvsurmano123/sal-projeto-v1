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
   * Compare-and-swap: mescla `mudancas` no item SOMENTE se ele existe, não
   * está `enviando` e (se `esperado` vier) o `payload` ainda é o que o chamador
   * leu, numa operação atômica (leitura + escrita). Se o payload mudou (outra
   * aba corrigiu o item no meio), devolve `'alterado'` sem escrever: nunca se
   * envia nem sobrescreve uma versão velha.
   */
  atualizarSeNaoEnviando(
    id: string,
    mudancas: Partial<ItemOutbox>,
    esperado?: EsperadoCas,
  ): Promise<ResultadoCas>;
  /**
   * Descarte atômico em cascata: dentro de UMA transação recalcula o item e
   * todos os que dependem dele (direta ou indiretamente), a partir do estado
   * ATUAL da fila, e remove tudo SOMENTE se nenhum está `enviando`. Devolve os
   * itens removidos (cópias, na ordem de `seq`) para que o chamador possa
   * recriá-los se precisar desfazer o descarte. Item ausente: `'ausente'`.
   */
  removerComDependentesSeNenhumEnviando(id: string): Promise<ResultadoDescarte>;
  getMeta<T>(chave: string): Promise<T | undefined>;
  setMeta<T>(chave: string, valor: T): Promise<void>;
  /**
   * Executa `fn` atomicamente (tudo ou nada). Dentro de `fn` use apenas
   * operações deste armazém — nada de rede ou de outros bancos.
   */
  transacao<T>(fn: () => Promise<T>): Promise<T>;
  /**
   * `true` quando `transacaoComEfeitos` cobre também as tabelas do banco local
   * onde os efeitos otimistas são gravados (fila e efeitos no MESMO banco: o app).
   */
  readonly efeitosNaTransacao?: boolean;
  /**
   * Como `transacao`, mas a transação inclui as tabelas dos efeitos otimistas:
   * se `fn` lançar, a fila E os efeitos voltam ao que eram (#57). Só use quando
   * `efeitosNaTransacao` for `true`. Dentro de `fn`: apenas operações do armazém
   * e do banco local (nada de rede).
   */
  transacaoComEfeitos?<T>(fn: () => Promise<T>): Promise<T>;
}

/** Resultado das escritas condicionais (`...SeNaoEnviando`). */
export type ResultadoCas = 'ok' | 'enviando' | 'ausente' | 'alterado';

/** O que o chamador leu e espera ainda encontrar no item (versão do payload). */
export interface EsperadoCas {
  payload: unknown;
}

/** Resultado do descarte em cascata. `removidos` só vem preenchido com `'ok'`. */
export interface ResultadoDescarte {
  resultado: 'ok' | 'enviando' | 'ausente';
  removidos: ItemOutbox[];
}

/** Confere se o payload atual ainda é o esperado (comparação estrutural). */
export function payloadConfere(atual: ItemOutbox, esperado?: EsperadoCas): boolean {
  if (!esperado) return true;
  return JSON.stringify(atual.payload) === JSON.stringify(esperado.payload);
}

/** `id` e todos os itens que dependem dele (direta ou indiretamente), em ordem de `seq`. */
export function itemEDependentes(itens: ItemOutbox[], id: string): ItemOutbox[] {
  const remover = new Set([id]);
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const item of itens) {
      if (!remover.has(item.id) && item.dependeDe?.some((d) => remover.has(d))) {
        remover.add(item.id);
        mudou = true;
      }
    }
  }
  return itens.filter((i) => remover.has(i.id));
}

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
