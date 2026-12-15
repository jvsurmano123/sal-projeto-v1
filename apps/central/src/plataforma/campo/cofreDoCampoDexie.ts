import type { CofreDoCampo, ItemDaFila, MarcacaoDoItem, NovoItemDaFila } from '@central/aplicacao';
import { liveQuery } from 'dexie';
import type { BancoDoAparelho } from './bancoDoAparelho.ts';

async function enfileirarUmaVez(banco: BancoDoAparelho, item: NovoItemDaFila): Promise<void> {
  await banco.transaction('rw', banco.fila, async () => {
    const id = item.lancamento.id;
    if ((await banco.fila.get(id)) !== undefined) return;
    const ultima = await banco.fila.orderBy('ordem').last();
    await banco.fila.add({ ...item, id, ordem: (ultima?.ordem ?? 0) + 1 });
  });
}

async function substituirItem(banco: BancoDoAparelho, idAntigo: string, novo: NovoItemDaFila): Promise<void> {
  await banco.transaction('rw', banco.fila, async () => {
    const id = novo.lancamento.id;
    if ((await banco.fila.get(id)) === undefined) {
      const ultima = await banco.fila.orderBy('ordem').last();
      await banco.fila.add({ ...novo, id, ordem: (ultima?.ordem ?? 0) + 1 });
    }
    await banco.fila.delete(idAntigo);
  });
}

async function marcarItens(banco: BancoDoAparelho, marcacoes: ReadonlyArray<MarcacaoDoItem>): Promise<void> {
  if (marcacoes.length === 0) return;
  await banco.transaction('rw', banco.fila, async () => {
    for (const { id, situacao, erro, enviadoEm } of marcacoes) {
      await banco.fila.update(id, { situacao, erro, enviadoEm });
    }
  });
}

export function criarCofreDoCampoDexie(banco: BancoDoAparelho): CofreDoCampo {
  return {
    lerPacote: async (fazendaId) => (await banco.pacotes.get(fazendaId)) ?? null,
    guardarPacote: async (pacote) => {
      await banco.pacotes.put(pacote);
    },
    lerFila: async (fazendaId): Promise<ReadonlyArray<ItemDaFila>> =>
      banco.fila.where('[fazendaId+ordem]').between([fazendaId, 0], [fazendaId, Infinity]).toArray(),
    enfileirar: (item) => enfileirarUmaVez(banco, item),
    marcar: (marcacoes) => marcarItens(banco, marcacoes),
    descartar: async (id) => {
      await banco.fila.delete(id);
    },
    reabrir: async (id, correcao) => {
      await banco.fila.update(id, { ...correcao, situacao: 'aguardando_envio', erro: null, enviadoEm: null });
    },
    substituir: (idAntigo, novo) => substituirItem(banco, idAntigo, novo),
    observar: (aoMudar) => {
      const assinatura = liveQuery(async () => {
        const [pacotes, fila] = await Promise.all([banco.pacotes.toCollection().primaryKeys(), banco.fila.toArray()]);
        return { pacotes, fila };
      }).subscribe({
        next: () => {
          aoMudar();
        },
      });
      return () => {
        assinatura.unsubscribe();
      };
    },
  };
}
