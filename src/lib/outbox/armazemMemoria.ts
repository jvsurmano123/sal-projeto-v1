/**
 * Armazém em memória, para testes. Mesmo comportamento do Dexie, sem disco.
 * Duas instâncias do processador podem compartilhar o MESMO objeto para
 * simular duas abas.
 */
import {
  CHAVE_SEQ,
  itemEDependentes,
  mesclarItem,
  payloadConfere,
  type ArmazemOutbox,
  type EsperadoCas,
  type ResultadoCas,
  type ResultadoDescarte,
} from './armazem';
import type { ItemOutbox } from './tipos';

/** Cópia profunda simples: o armazém nunca devolve referências internas (como o IndexedDB). */
function copiar<T>(valor: T): T {
  return valor === undefined ? valor : structuredClone(valor);
}

export class ArmazemMemoria implements ArmazemOutbox {
  readonly itens = new Map<string, ItemOutbox>();
  readonly meta = new Map<string, unknown>();

  async proximoSeq(): Promise<number> {
    let maior = (this.meta.get(CHAVE_SEQ) as number | undefined) ?? 0;
    for (const item of this.itens.values()) if (item.seq > maior) maior = item.seq;
    const proximo = maior + 1;
    this.meta.set(CHAVE_SEQ, proximo);
    return proximo;
  }

  async inserirSeAusente(item: ItemOutbox): Promise<boolean> {
    if (this.itens.has(item.id)) return false;
    for (const existente of this.itens.values()) {
      if (existente.seq === item.seq) throw new Error(`outbox: seq ${item.seq} duplicado`);
    }
    this.itens.set(item.id, copiar(item));
    return true;
  }

  async atualizar(id: string, mudancas: Partial<ItemOutbox>): Promise<void> {
    const atual = this.itens.get(id);
    if (!atual) return;
    this.itens.set(id, copiar(mesclarItem(atual, mudancas)));
  }

  async remover(ids: string | string[]): Promise<void> {
    for (const id of Array.isArray(ids) ? ids : [ids]) this.itens.delete(id);
  }

  // Sem `await` entre ler e escrever: atômico no laço de eventos.
  async atualizarSeNaoEnviando(
    id: string,
    mudancas: Partial<ItemOutbox>,
    esperado?: EsperadoCas,
  ): Promise<ResultadoCas> {
    const atual = this.itens.get(id);
    if (!atual) return 'ausente';
    if (!payloadConfere(atual, esperado)) return 'alterado';
    if (atual.estado === 'enviando') return 'enviando';
    this.itens.set(id, copiar(mesclarItem(atual, mudancas)));
    return 'ok';
  }

  async removerComDependentesSeNenhumEnviando(id: string): Promise<ResultadoDescarte> {
    if (!this.itens.has(id)) return { resultado: 'ausente', removidos: [] };
    const todos = [...this.itens.values()].sort((a, b) => a.seq - b.seq);
    const alvos = itemEDependentes(todos, id);
    if (alvos.some((i) => i.estado === 'enviando')) return { resultado: 'enviando', removidos: [] };
    for (const i of alvos) this.itens.delete(i.id);
    return { resultado: 'ok', removidos: alvos.map(copiar) };
  }

  async obter(id: string): Promise<ItemOutbox | undefined> {
    return copiar(this.itens.get(id));
  }

  async listarPorSeq(): Promise<ItemOutbox[]> {
    return [...this.itens.values()].sort((a, b) => a.seq - b.seq).map(copiar);
  }

  async contar(): Promise<number> {
    return this.itens.size;
  }

  async getMeta<T>(chave: string): Promise<T | undefined> {
    return copiar(this.meta.get(chave) as T | undefined);
  }

  async setMeta<T>(chave: string, valor: T): Promise<void> {
    this.meta.set(chave, copiar(valor));
  }

  /**
   * Em memória cada operação já é atômica; a "transação" só roda `fn`.
   * (Sem rollback: os testes que precisam de atomicidade usam o Dexie.)
   */
  async transacao<T>(fn: () => Promise<T>): Promise<T> {
    return fn();
  }
}
