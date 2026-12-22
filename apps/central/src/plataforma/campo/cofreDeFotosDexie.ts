import type { CofreDeFotos } from '@central/aplicacao';
import { Dexie } from 'dexie';
import type { BancoDoAparelho } from './bancoDoAparelho.ts';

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
    trocar: async (idAntigo, nova) => {
      await banco.transaction('rw', banco.fotos, async () => {
        await banco.fotos.add(nova);
        await banco.fotos.delete(idAntigo);
      });
    },
    completarLocalizacao: async (id, localizacao) => {
      await banco.fotos.update(id, localizacao);
    },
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
