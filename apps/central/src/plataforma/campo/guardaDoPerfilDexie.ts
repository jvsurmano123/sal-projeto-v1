import type { GuardaDoPerfil } from '@central/aplicacao';
import { liveQuery } from 'dexie';
import type { BancoDoAparelho } from './bancoDoAparelho.ts';

export function criarGuardaDoPerfilDexie(banco: BancoDoAparelho): GuardaDoPerfil {
  return {
    lerUltimo: async () => {
      const perfis = await banco.perfis.toArray();
      return perfis.toSorted((a, b) => b.guardadoEm.localeCompare(a.guardadoEm))[0] ?? null;
    },
    guardar: async (perfil) => {
      await banco.transaction('rw', banco.perfis, async () => {
        const registroDoAparelho = (await banco.perfis.get(perfil.usuarioId))?.registroDoAparelho;
        await banco.perfis.clear();
        await banco.perfis.put({ ...perfil, ...(registroDoAparelho === undefined ? {} : { registroDoAparelho }) });
      });
    },
    esquecer: async () => {
      await banco.perfis.clear();
    },
    marcarRegistro: async (usuarioId, registroDoAparelho) => {
      await banco.perfis.update(usuarioId, { registroDoAparelho });
    },
    observar: (aoMudar) => {
      const assinatura = liveQuery(() => banco.perfis.toArray()).subscribe({ next: aoMudar });
      return () => {
        assinatura.unsubscribe();
      };
    },
  };
}
