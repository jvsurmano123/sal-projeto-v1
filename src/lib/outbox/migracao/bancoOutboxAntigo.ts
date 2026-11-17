/**
 * Migração do banco próprio antigo da outbox (`maxima_outbox`) para as tabelas
 * `outbox`/`outbox_meta` do banco local `sal-campo`.
 *
 * A primeira versão da outbox guardava a fila num Dexie separado. Ao abrir,
 * os itens de lá entram na fila nova com o MESMO id (chave de idempotência:
 * nada duplica no servidor), na mesma ordem e com o mesmo estado ("com
 * problema" continua com problema). O banco antigo só é apagado depois que
 * todos os itens foram gravados (o núcleo chama `limpar` só nesse caso).
 */
import Dexie from 'dexie';
import { NOME_BANCO_OUTBOX, criarBancoOutbox } from '../armazemDexie';
import type { ItemMigrado, ItemOutbox, MigradorFilaAntiga } from '../tipos';

/** Converte um item do banco antigo (só os campos que a fila nova recalcula ficam de fora). */
export function converterItemAntigo(item: ItemOutbox): ItemMigrado {
  const migrado: ItemMigrado = {
    id: item.id,
    tipo: item.tipo,
    payload: item.payload,
    criadoEm: item.criadoEm,
  };
  if (item.usuarioId) migrado.usuarioId = item.usuarioId;
  if (item.farmId) migrado.farmId = item.farmId;
  if (item.dependeDe?.length) migrado.dependeDe = [...item.dependeDe];
  if (item.estado === 'falhou') {
    migrado.falhou = { mensagem: item.erro?.mensagem || 'O servidor recusou este lançamento.' };
    if (item.erro?.codigo) migrado.falhou.codigo = item.erro.codigo;
  }
  return migrado;
}

export function criarMigradorBancoOutboxAntigo(nome: string = NOME_BANCO_OUTBOX): MigradorFilaAntiga {
  return {
    nome: `banco antigo da outbox (${nome})`,
    async ler() {
      // `exists` não cria o banco quando ele não existe.
      if (!(await Dexie.exists(nome))) return [];
      const db = criarBancoOutbox(nome);
      try {
        const itens = await db.outbox.orderBy('seq').toArray();
        return itens.map(converterItemAntigo);
      } finally {
        db.close();
      }
    },
    async limpar() {
      if (await Dexie.exists(nome)) await Dexie.delete(nome);
    },
  };
}

export const migradorBancoOutboxAntigo = criarMigradorBancoOutboxAntigo();
