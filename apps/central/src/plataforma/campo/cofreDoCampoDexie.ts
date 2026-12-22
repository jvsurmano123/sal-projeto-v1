import {
  marcacaoDoResultado,
  type CofreDoCampo,
  type FotoPendente,
  type MarcacaoDoItem,
  type NovoItemDaFila,
  type ResultadoDoEnvio,
} from '@central/aplicacao';
import { filaDepoisDoPacote, instanteDoAceite, pacoteMaisNovo, type PacoteDoCampo } from '@central/dominio';
import { liveQuery } from 'dexie';
import type { BancoDoAparelho, LinhaDaFila } from './bancoDoAparelho.ts';

async function enfileirarUmaVez(banco: BancoDoAparelho, item: NovoItemDaFila): Promise<void> {
  await banco.transaction('rw', banco.fila, async () => {
    const id = item.lancamento.id;
    if ((await banco.fila.get(id)) !== undefined) return;
    const ultima = await banco.fila.orderBy('ordem').last();
    await banco.fila.add({ ...item, id, ordem: (ultima?.ordem ?? 0) + 1 });
  });
}

type Substituicao = {
  readonly idAntigo: string;
  readonly novo: NovoItemDaFila;
  readonly fotoDoNovo: (foto: FotoPendente) => FotoPendente;
};

async function substituirItem(banco: BancoDoAparelho, { idAntigo, novo, fotoDoNovo }: Substituicao): Promise<boolean> {
  return banco.transaction('rw', banco.fila, banco.fotos, async () => {
    if ((await banco.fila.get(idAntigo)) === undefined) return false;
    const id = novo.lancamento.id;
    if ((await banco.fila.get(id)) === undefined) {
      const ultima = await banco.fila.orderBy('ordem').last();
      await banco.fila.add({ ...novo, id, ordem: (ultima?.ordem ?? 0) + 1 });
    }
    const fotos = await banco.fotos.where('eventoId').equals(idAntigo).toArray();
    await banco.fotos.bulkAdd(fotos.map(fotoDoNovo));
    await banco.fotos.bulkDelete(fotos.filter(({ situacao }) => situacao !== 'enviada').map((foto) => foto.id));
    await banco.fila.delete(idAntigo);
    return true;
  });
}

async function marcarItens(banco: BancoDoAparelho, marcacoes: ReadonlyArray<MarcacaoDoItem>): Promise<void> {
  if (marcacoes.length === 0) return;
  await banco.transaction('rw', banco.fila, async () => {
    for (const { id, situacao, erro, enviadoEm, de } of marcacoes) {
      if (de !== undefined && (await banco.fila.get(id))?.situacao !== de) continue;
      await banco.fila.update(id, { situacao, erro, enviadoEm });
    }
  });
}

function lerFila(banco: BancoDoAparelho, fazendaId: string): Promise<LinhaDaFila[]> {
  return banco.fila.where('[fazendaId+ordem]').between([fazendaId, 0], [fazendaId, Infinity]).toArray();
}

async function eventosComFotoPendente(
  banco: BancoDoAparelho,
  eventos: ReadonlyArray<string>,
): Promise<ReadonlyArray<string>> {
  if (eventos.length === 0) return [];
  const fotos = await banco.fotos
    .where('eventoId')
    .anyOf([...eventos])
    .toArray();
  return fotos.filter(({ situacao }) => situacao !== 'enviada').map(({ eventoId }) => eventoId);
}

async function guardarPacoteEConferirFila(
  banco: BancoDoAparelho,
  pacote: PacoteDoCampo,
  aceitosAntes: ReadonlyArray<string>,
): Promise<void> {
  await banco.transaction('rw', banco.pacotes, banco.fila, banco.fotos, async () => {
    if (!pacoteMaisNovo((await banco.pacotes.get(pacote.fazendaId)) ?? null, pacote)) return;
    await banco.pacotes.put(pacote);
    const fila = await lerFila(banco, pacote.fazendaId);
    const candidatos = filaDepoisDoPacote(pacote, fila, { aceitosAntes, comFotoPendente: [] }).retirar;
    const comFotoPendente = await eventosComFotoPendente(banco, candidatos);
    const { mudancas, retirar } = filaDepoisDoPacote(pacote, fila, { aceitosAntes, comFotoPendente });
    for (const { id, ...mudanca } of mudancas) await banco.fila.update(id, { ...mudanca, erro: null });
    await banco.fila.bulkDelete([...retirar]);
  });
}

async function marcarOsEnviados(banco: BancoDoAparelho, { fazendaId, resultados, agora }: Remessa): Promise<void> {
  await banco.transaction('rw', banco.pacotes, banco.fila, async () => {
    const aceitoEm = instanteDoAceite((await banco.pacotes.get(fazendaId)) ?? null, agora);
    await marcarItens(
      banco,
      resultados.map((resultado) => marcacaoDoResultado(resultado, aceitoEm)),
    );
  });
}

type Remessa = {
  readonly fazendaId: string;
  readonly resultados: ReadonlyArray<ResultadoDoEnvio>;
  readonly agora: string;
};

export function criarCofreDoCampoDexie(banco: BancoDoAparelho): CofreDoCampo {
  return {
    lerPacote: async (fazendaId) => (await banco.pacotes.get(fazendaId)) ?? null,
    guardarPacote: (pacote, aceitosAntes = []) => guardarPacoteEConferirFila(banco, pacote, aceitosAntes),
    lerFila: (fazendaId) => lerFila(banco, fazendaId),
    enfileirar: (item) => enfileirarUmaVez(banco, item),
    marcar: (marcacoes) => marcarItens(banco, marcacoes),
    marcarEnviados: (fazendaId, resultados, agora) => marcarOsEnviados(banco, { fazendaId, resultados, agora }),
    descartar: async (id) => {
      await banco.fila.delete(id);
    },
    reabrir: async (id, correcao) => {
      await banco.fila.update(id, { ...correcao, situacao: 'aguardando_envio', erro: null, enviadoEm: null });
    },
    substituir: (idAntigo, novo, fotoDoNovo) => substituirItem(banco, { idAntigo, novo, fotoDoNovo }),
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
