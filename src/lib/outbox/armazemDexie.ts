/**
 * Armazém da outbox em IndexedDB (Dexie).
 *
 * Hoje usa um banco próprio, `maxima_outbox`. O esquema das duas tabelas é
 * IDÊNTICO ao que a frente `offline-banco-local` reservou no banco
 * `sal-campo`; quando ele chegar, a troca é só passar as tabelas de lá:
 *
 * ```ts
 * new ArmazemDexie({ db: salCampo, outbox: salCampo.outbox, meta: salCampo.outbox_meta })
 * ```
 */
import Dexie, { type Table } from 'dexie';
import { CHAVE_SEQ, mesclarItem, type ArmazemOutbox, type RegistroMeta } from './armazem';
import type { ItemOutbox } from './tipos';

export const NOME_BANCO_OUTBOX = 'maxima_outbox';

/** Esquema reservado (o mesmo no banco 'sal-campo'). Não mude um sem o outro. */
export const ESQUEMA_OUTBOX = {
  outbox: 'id, &seq, estado, tipo, [farmId+usuarioId]',
  outbox_meta: '&chave',
} as const;

export type BancoOutbox = Dexie & {
  outbox: Table<ItemOutbox, string>;
  outbox_meta: Table<RegistroMeta, string>;
};

/** Abre (preguiçosamente) o banco próprio da outbox. */
export function criarBancoOutbox(nome: string = NOME_BANCO_OUTBOX): BancoOutbox {
  const db = new Dexie(nome) as BancoOutbox;
  db.version(1).stores(ESQUEMA_OUTBOX);
  return db;
}

export interface TabelasOutbox {
  db: Dexie;
  outbox: Table<ItemOutbox, string>;
  meta: Table<RegistroMeta, string>;
}

export class ArmazemDexie implements ArmazemOutbox {
  private readonly db: Dexie;
  private readonly outbox: Table<ItemOutbox, string>;
  private readonly meta: Table<RegistroMeta, string>;

  constructor(tabelas: TabelasOutbox) {
    this.db = tabelas.db;
    this.outbox = tabelas.outbox;
    this.meta = tabelas.meta;
  }

  /** Atalho para o banco próprio (`criarBancoOutbox`). */
  static deBanco(db: BancoOutbox): ArmazemDexie {
    return new ArmazemDexie({ db, outbox: db.outbox, meta: db.outbox_meta });
  }

  transacao<T>(fn: () => Promise<T>): Promise<T> {
    return this.db.transaction('rw', this.outbox, this.meta, fn);
  }

  proximoSeq(): Promise<number> {
    return this.transacao(async () => {
      const registro = await this.meta.get(CHAVE_SEQ);
      const contador = typeof registro?.valor === 'number' ? registro.valor : 0;
      // Se o contador se perdeu, nunca reutiliza um seq que ainda está na fila.
      const ultimo = await this.outbox.orderBy('seq').last();
      const proximo = Math.max(contador, ultimo?.seq ?? 0) + 1;
      await this.meta.put({ chave: CHAVE_SEQ, valor: proximo });
      return proximo;
    });
  }

  inserirSeAusente(item: ItemOutbox): Promise<boolean> {
    return this.transacao(async () => {
      if (await this.outbox.get(item.id)) return false;
      await this.outbox.add(item);
      return true;
    });
  }

  atualizar(id: string, mudancas: Partial<ItemOutbox>): Promise<void> {
    return this.transacao(async () => {
      const atual = await this.outbox.get(id);
      if (!atual) return;
      await this.outbox.put(mesclarItem(atual, mudancas));
    });
  }

  async remover(ids: string | string[]): Promise<void> {
    await this.outbox.bulkDelete(Array.isArray(ids) ? ids : [ids]);
  }

  obter(id: string): Promise<ItemOutbox | undefined> {
    return this.outbox.get(id);
  }

  listarPorSeq(): Promise<ItemOutbox[]> {
    return this.outbox.orderBy('seq').toArray();
  }

  contar(): Promise<number> {
    return this.outbox.count();
  }

  async getMeta<T>(chave: string): Promise<T | undefined> {
    const registro = await this.meta.get(chave);
    return registro?.valor as T | undefined;
  }

  async setMeta<T>(chave: string, valor: T): Promise<void> {
    await this.meta.put({ chave, valor });
  }
}
