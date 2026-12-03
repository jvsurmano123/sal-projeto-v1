import type { GuardaDoPerfil } from '@central/aplicacao';
import type { BancoDoAparelho } from './bancoDoAparelho.ts';

export function criarGuardaDoPerfilDexie(banco: BancoDoAparelho): GuardaDoPerfil {
  return {
    lerUltimo: async () => {
      const perfis = await banco.perfis.toArray();
      return perfis.toSorted((a, b) => b.guardadoEm.localeCompare(a.guardadoEm))[0] ?? null;
    },
    guardar: async (perfil) => {
      await banco.transaction('rw', banco.perfis, async () => {
        await banco.perfis.clear();
        await banco.perfis.put(perfil);
      });
    },
    esquecer: async () => {
      await banco.perfis.clear();
    },
  };
}
