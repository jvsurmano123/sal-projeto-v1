/**
 * Outbox no banco local `sal-campo` (`src/lib/bancoLocal.ts`).
 *
 * - A fila fica nas tabelas `outbox` e `outbox_meta` de lá (mesmo esquema de
 *   `ESQUEMA_OUTBOX`).
 * - Os efeitos otimistas são gravados nas linhas do ESCOPO do lançamento
 *   (`${farmId}:${usuarioId}`, chave `[escopo+id]`): uma morte offline já
 *   baixa `lots.animal_count` e uma batida offline já baixa
 *   `supplement_ingredients.current_stock` no aparelho de quem lançou.
 *
 * A ligação com o pacote de campo (reaplicador e contador) fica em `ligar.ts`,
 * porque usa a API pública da outbox.
 */
import type { Table } from 'dexie';
import { bancoLocal, escopoDe, type BancoLocal, type Escopo } from '@/lib/bancoLocal';
import type { RegistroMeta } from './armazem';
import type { TabelasOutbox } from './armazemDexie';
import type { BancoLocalOtimista, BancoLocalPorEscopo, ItemOutbox, TabelaLocal } from './tipos';

/** Tabelas da outbox dentro do banco local. */
export function tabelasOutboxDe(db: BancoLocal): TabelasOutbox {
  return {
    db,
    outbox: db.outbox as unknown as Table<ItemOutbox, string>,
    meta: db.outbox_meta as unknown as Table<RegistroMeta, string>,
    // Tabelas que os efeitos otimistas gravam: entram na transação de
    // descartar/corrigir para o item e o efeito andarem juntos (#57).
    tabelasDeEfeito: [db.lots, db.distribuicoes, db.supplement_ingredients] as unknown as Table[],
  };
}

/** Escopo de quem lançou, ou `null` se o item não diz a fazenda e o usuário. */
export function escopoDoItem(item: Pick<ItemOutbox, 'farmId' | 'usuarioId'>): Escopo | null {
  return item.farmId && item.usuarioId ? escopoDe(item.farmId, item.usuarioId) : null;
}

/**
 * As linhas do banco local de UM escopo, no formato que o núcleo usa. Grava
 * a linha inteira (com `escopo`); as marcas `_pendentes`/`_desfazer` vão junto.
 */
export function bancoDoEscopo(db: BancoLocal, escopo: Escopo): BancoLocalOtimista {
  const tabela = (nome: TabelaLocal) =>
    db[nome] as unknown as Table<Record<string, unknown> & { id: string }, [Escopo, string]>;
  return {
    async obter<T extends { id: string }>(nome: TabelaLocal, id: string) {
      return (await tabela(nome).get([escopo, id])) as unknown as T | undefined;
    },
    async gravar<T extends { id: string }>(nome: TabelaLocal, registro: T) {
      await tabela(nome).put({ ...(registro as unknown as Record<string, unknown>), id: registro.id, escopo });
    },
    async remover(nome: TabelaLocal, id: string) {
      await tabela(nome).delete([escopo, id]);
    },
    async listar<T extends { id: string }>(nome: TabelaLocal) {
      return (await tabela(nome).where('escopo').equals(escopo).toArray()) as unknown as T[];
    },
  };
}

/** Banco local do app: cada item grava no escopo de quem o lançou. */
export const bancoLocalPorEscopo: BancoLocalPorEscopo = {
  doItem(item) {
    const escopo = escopoDoItem(item);
    return escopo ? bancoDoEscopo(bancoLocal(), escopo) : null;
  },
};
