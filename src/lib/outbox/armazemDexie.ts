/**
 * Armazém da outbox em IndexedDB (Dexie).
 *
 * No app, as tabelas `outbox` e `outbox_meta` ficam no banco local
 * `sal-campo` (`src/lib/bancoLocal.ts`), com o esquema abaixo; a ligação está
 * em `bancoLocalSalCampo.ts`. O banco próprio `maxima_outbox`
 * (`criarBancoOutbox`) foi a primeira versão: hoje só é lido pela migração
 * (`migracao/bancoOutboxAntigo.ts`) e pelos testes do núcleo.
 */
import Dexie, { type Table } from 'dexie';
import {
  CHAVE_SEQ,
  itemEDependentes,
  mesclarItem,
  payloadConfere,
  type ArmazemOutbox,
  type EsperadoCas,
  type RegistroMeta,
  type ResultadoCas,
  type ResultadoDescarte,
} from './armazem';
import type { ItemOutbox } from './tipos';

export const NOME_BANCO_OUTBOX = 'maxima_outbox';

/** Esquema da outbox (o mesmo do banco 'sal-campo'). Não mude um sem o outro. */
export const ESQUEMA_OUTBOX = {
  outbox: 'id, &seq, estado, tipo, [farmId+usuarioId]',
  outbox_meta: '&chave',
} as const;

export type BancoOutbox = Dexie & {
  outbox: Table<ItemOutbox, string>;
  outbox_meta: Table<RegistroMeta, string>;
};

/** Abre (preguiçosamente) o banco próprio antigo da outbox (`maxima_outbox`). */
export function criarBancoOutbox(nome: string = NOME_BANCO_OUTBOX): BancoOutbox {
  const db = new Dexie(nome) as BancoOutbox;
  db.version(1).stores(ESQUEMA_OUTBOX);
  return db;
}

export interface TabelasOutbox {
  db: Dexie;
  outbox: Table<ItemOutbox, string>;
  meta: Table<RegistroMeta, string>;
  /** Tabelas dos efeitos otimistas (mesmo banco): entram em `transacaoComEfeitos`. */
  tabelasDeEfeito?: Table[];
}

export class ArmazemDexie implements ArmazemOutbox {
  private readonly db: Dexie;
  private readonly outbox: Table<ItemOutbox, string>;
  private readonly meta: Table<RegistroMeta, string>;
  private readonly tabelasDeEfeito: Table[];

  constructor(tabelas: TabelasOutbox) {
    this.db = tabelas.db;
    this.outbox = tabelas.outbox;
    this.meta = tabelas.meta;
    this.tabelasDeEfeito = tabelas.tabelasDeEfeito ?? [];
  }

  get efeitosNaTransacao(): boolean {
    return this.tabelasDeEfeito.length > 0;
  }

  transacaoComEfeitos<T>(fn: () => Promise<T>): Promise<T> {
    return this.db.transaction('rw', [this.outbox, this.meta, ...this.tabelasDeEfeito], fn);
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

  atualizarSeNaoEnviando(
    id: string,
    mudancas: Partial<ItemOutbox>,
    esperado?: EsperadoCas,
  ): Promise<ResultadoCas> {
    return this.transacao(async () => {
      const atual = await this.outbox.get(id);
      if (!atual) return 'ausente' as const;
      if (!payloadConfere(atual, esperado)) return 'alterado' as const;
      if (atual.estado === 'enviando') return 'enviando' as const;
      await this.outbox.put(mesclarItem(atual, mudancas));
      return 'ok' as const;
    });
  }

  removerComDependentesSeNenhumEnviando(id: string): Promise<ResultadoDescarte> {
    return this.transacao(async () => {
      const todos = await this.outbox.orderBy('seq').toArray();
      if (!todos.some((i) => i.id === id)) return { resultado: 'ausente' as const, removidos: [] };
      const alvos = itemEDependentes(todos, id);
      if (alvos.some((i) => i.estado === 'enviando')) return { resultado: 'enviando' as const, removidos: [] };
      await this.outbox.bulkDelete(alvos.map((i) => i.id));
      return { resultado: 'ok' as const, removidos: alvos };
    });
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

/**
 * Armazém que pega as tabelas a cada operação. Serve para o banco local do
 * app, que é um singleton trocável nos testes (`trocarBancoLocalParaTeste`).
 */
export class ArmazemDexiePreguicoso implements ArmazemOutbox {
  private readonly tabelas: () => TabelasOutbox;

  constructor(tabelas: () => TabelasOutbox) {
    this.tabelas = tabelas;
  }

  private atual(): ArmazemDexie {
    return new ArmazemDexie(this.tabelas());
  }

  get efeitosNaTransacao(): boolean {
    return this.atual().efeitosNaTransacao;
  }
  transacaoComEfeitos<T>(fn: () => Promise<T>): Promise<T> {
    return this.atual().transacaoComEfeitos(fn);
  }
  transacao<T>(fn: () => Promise<T>): Promise<T> {
    return this.atual().transacao(fn);
  }
  proximoSeq(): Promise<number> {
    return this.atual().proximoSeq();
  }
  inserirSeAusente(item: ItemOutbox): Promise<boolean> {
    return this.atual().inserirSeAusente(item);
  }
  atualizar(id: string, mudancas: Partial<ItemOutbox>): Promise<void> {
    return this.atual().atualizar(id, mudancas);
  }
  remover(ids: string | string[]): Promise<void> {
    return this.atual().remover(ids);
  }
  atualizarSeNaoEnviando(
    id: string,
    mudancas: Partial<ItemOutbox>,
    esperado?: EsperadoCas,
  ): Promise<ResultadoCas> {
    return this.atual().atualizarSeNaoEnviando(id, mudancas, esperado);
  }
  removerComDependentesSeNenhumEnviando(id: string): Promise<ResultadoDescarte> {
    return this.atual().removerComDependentesSeNenhumEnviando(id);
  }
  obter(id: string): Promise<ItemOutbox | undefined> {
    return this.atual().obter(id);
  }
  listarPorSeq(): Promise<ItemOutbox[]> {
    return this.atual().listarPorSeq();
  }
  contar(): Promise<number> {
    return this.atual().contar();
  }
  getMeta<T>(chave: string): Promise<T | undefined> {
    return this.atual().getMeta<T>(chave);
  }
  setMeta<T>(chave: string, valor: T): Promise<void> {
    return this.atual().setMeta<T>(chave, valor);
  }
}
