import type { CofreDeFotos } from '@central/aplicacao';
import { liveQuery } from 'dexie';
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
    observar: (aoMudar) => {
      const assinatura = liveQuery(() => banco.fotos.count()).subscribe({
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
