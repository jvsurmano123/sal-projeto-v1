import type { CofreDeFotos, FotoPendente } from '@central/aplicacao';
import { Dexie } from 'dexie';
import type { BancoDoAparelho } from './bancoDoAparelho.ts';

type Localizacao = Pick<FotoPendente, 'latitude' | 'longitude' | 'precisaoM'>;

function trocarFoto(banco: BancoDoAparelho, idAntigo: string, nova: FotoPendente): Promise<boolean> {
  return banco.transaction('rw', banco.fotos, async () => {
    if ((await banco.fotos.get(idAntigo)) === undefined) return false;
    await banco.fotos.add(nova);
    await banco.fotos.delete(idAntigo);
    return true;
  });
}

async function localizarFoto(banco: BancoDoAparelho, id: string, localizacao: Localizacao): Promise<void> {
  await banco.transaction('rw', banco.fotos, async () => {
    const foto = await banco.fotos.get(id);
    if (foto !== undefined) await banco.fotos.update(id, localizacao);
    if (foto !== undefined && foto.situacao !== 'enviada') return;
    await banco.fotos.filter(({ idsAnteriores = [] }) => idsAnteriores.includes(id)).modify(localizacao);
  });
}

export function criarCofreDeFotosDexie(banco: BancoDoAparelho): CofreDeFotos {
  return {
    guardar: async (foto) => {
      await banco.fotos.put(foto);
    },
    lerDoEvento: (fazendaId, eventoId) =>
      banco.fotos.where('[fazendaId+eventoId]').equals([fazendaId, eventoId]).reverse().sortBy('tiradaEm'),
    lerPendentes: (fazendaId) =>
      banco.fotos
        .where('fazendaId')
        .equals(fazendaId)
        .filter((foto) => foto.situacao !== 'enviada')
        .toArray(),
    marcar: async (id, situacao, erro) => {
      await banco.fotos.update(id, { situacao, erro });
    },
    descartar: (id) => banco.fotos.delete(id),
    trocar: (idAntigo, nova) => trocarFoto(banco, idAntigo, nova),
    completarLocalizacao: (id, localizacao) => localizarFoto(banco, id, localizacao),
    observar: (aoMudar) => {
      const tabela = `idb://${banco.name}/fotos/`;
      const aoGravar = (partes: object) => {
        if (Object.keys(partes).some((parte) => parte.startsWith(tabela))) aoMudar();
      };
      Dexie.on.storagemutated.subscribe(aoGravar);
      return () => {
        Dexie.on.storagemutated.unsubscribe(aoGravar);
      };
    },
  };
}
