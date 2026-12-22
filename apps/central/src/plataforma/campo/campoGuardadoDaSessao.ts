import type { GuardaDoPerfil } from '@central/aplicacao';
import { pessoaDoAparelho } from '../supabase/sessaoGuardada.ts';
import { abrirBancoDoAparelho } from './bancoDoAparelho.ts';
import { criarGuardaDoPerfilDexie } from './guardaDoPerfilDexie.ts';

export function guardaDaPessoaDaSessao(guarda: GuardaDoPerfil, armazenamento: Storage): GuardaDoPerfil {
  return {
    ...guarda,
    lerUltimo: async () => {
      const pessoa = pessoaDoAparelho(armazenamento);
      const perfil = pessoa === null ? null : await guarda.lerUltimo();
      return perfil?.usuarioId === pessoa ? perfil : null;
    },
  };
}

export function criarCampoGuardadoDaSessao(
  armazenamento: Storage,
  guarda: GuardaDoPerfil = criarGuardaDoPerfilDexie(abrirBancoDoAparelho()),
) {
  const { lerUltimo } = guardaDaPessoaDaSessao(guarda, armazenamento);
  return async (): Promise<boolean> => (await lerUltimo()) !== null;
}
