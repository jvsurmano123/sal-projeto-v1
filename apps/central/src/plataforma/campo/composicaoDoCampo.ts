import { ligarCampoNoAparelho, type CasosDeUsoDoCampo } from '@central/aplicacao';
import { geradorDeIdDoAparelho } from '../ids.ts';
import { transcritorDaVozExemplo } from '../memoria/transcritorDaVozExemplo.ts';
import { relogioDoAparelho } from '../relogio.ts';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { abrirBancoDoAparelho } from './bancoDoAparelho.ts';
import { criarCofreDoCampoDexie } from './cofreDoCampoDexie.ts';
import { criarConexaoDoNavegador } from './conexaoDoNavegador.ts';
import { criarGuardaDoPerfilDexie } from './guardaDoPerfilDexie.ts';
import { idDoAparelho } from './idDoAparelho.ts';
import { lerPerfilDoCampo } from './perfilDoCampoSupabase.ts';
import { criarServidorDoCampoSupabase } from './servidorDoCampoSupabase.ts';

export function comporCampoNoAparelho(cliente: ClienteSupabase, janela: Window): CasosDeUsoDoCampo {
  const banco = abrirBancoDoAparelho();
  return ligarCampoNoAparelho({
    cofre: criarCofreDoCampoDexie(banco),
    servidor: criarServidorDoCampoSupabase(cliente, idDoAparelho(janela.localStorage)),
    guarda: criarGuardaDoPerfilDexie(banco),
    perfil: {
      lerPerfil: () => lerPerfilDoCampo(cliente, () => new Date(relogioDoAparelho.agora())),
      sair: async () => {
        const { error } = await cliente.auth.signOut();
        if (error !== null) await cliente.auth.signOut({ scope: 'local' });
      },
    },
    relogio: relogioDoAparelho,
    ids: geradorDeIdDoAparelho,
    voz: transcritorDaVozExemplo,
    conexao: criarConexaoDoNavegador(janela),
  });
}
