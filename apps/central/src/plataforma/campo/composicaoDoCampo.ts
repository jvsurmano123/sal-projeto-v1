import {
  ligarCampoNoAparelho,
  type CasosDeUsoDoCampo,
  type ConexaoDoAparelho,
  type ErroDoPerfil,
  type PerfilDoCampo,
} from '@central/aplicacao';
import { falha, type Resultado } from '@central/dominio';
import { geradorDeIdDoAparelho } from '../ids.ts';
import { criarGravadorDaVozDoNavegador } from './gravadorDaVozDoNavegador.ts';
import { relogioDoAparelho } from '../relogio.ts';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { abrirBancoDoAparelho } from './bancoDoAparelho.ts';
import { criarCofreDeFotosDexie } from './cofreDeFotosDexie.ts';
import { criarCofreDoCampoDexie } from './cofreDoCampoDexie.ts';
import { criarConexaoDoNavegador } from './conexaoDoNavegador.ts';
import { criarGuardaDoPerfilDexie } from './guardaDoPerfilDexie.ts';
import { idDoAparelho } from './idDoAparelho.ts';
import { segredoDoAparelho } from './segredoDoAparelho.ts';
import { criarLeitorDeGuiasSupabase } from './leitorDeGuiasSupabase.ts';
import { lerPerfilDoCampo, registrarAparelhoNaCentral } from './perfilDoCampoSupabase.ts';
import { criarServidorDeFotosSupabase } from './servidorDeFotosSupabase.ts';
import { criarServidorDoCampoSupabase } from './servidorDoCampoSupabase.ts';

const PRAZO_PARA_LER_O_PERFIL_EM_MS = 5000;

export function avaliarDepois<T>(avaliar: () => Promise<T>): Promise<T> {
  return Promise.resolve().then(avaliar);
}

function lerPerfilSeHouverSinal(cliente: ClienteSupabase, conexao: ConexaoDoAparelho) {
  if (!conexao.estaOnline()) return Promise.resolve(falha({ codigo: 'sem_conexao' as const }));
  const prazo = new Promise<Resultado<PerfilDoCampo, ErroDoPerfil>>((resolver) => {
    setTimeout(() => {
      resolver(falha({ codigo: 'sem_conexao' }));
    }, PRAZO_PARA_LER_O_PERFIL_EM_MS);
  });
  return Promise.race([lerPerfilDoCampo(cliente, () => new Date(relogioDoAparelho.agora())), prazo]);
}

export type SaidaDaSessao = {
  readonly signOut: (opcoes?: { readonly scope: 'local' }) => Promise<{ readonly error: unknown }>;
};

export function sairDoCampoNoAparelho(sessao: SaidaDaSessao, antesDeSair: () => Promise<void>) {
  return async (): Promise<void> => {
    await antesDeSair().catch(() => undefined);
    const { error } = await sessao.signOut();
    if (error !== null) await sessao.signOut({ scope: 'local' });
  };
}

export function comporCampoNoAparelho(
  cliente: ClienteSupabase,
  janela: Window,
  antesDeSair: () => Promise<void> = () => Promise.resolve(),
): CasosDeUsoDoCampo {
  const banco = abrirBancoDoAparelho();
  const conexao = criarConexaoDoNavegador(janela);
  const aparelhoId = idDoAparelho(janela.localStorage);
  const segredo = segredoDoAparelho(janela.localStorage);
  return ligarCampoNoAparelho({
    cofre: criarCofreDoCampoDexie(banco),
    servidor: criarServidorDoCampoSupabase(cliente, aparelhoId, segredo),
    cofreFotos: criarCofreDeFotosDexie(banco),
    servidorDeFotos: criarServidorDeFotosSupabase(cliente),
    guarda: criarGuardaDoPerfilDexie(banco),
    perfil: {
      lerPerfil: () => lerPerfilSeHouverSinal(cliente, conexao),
      sair: sairDoCampoNoAparelho(cliente.auth, antesDeSair),
      registrarAparelho: () => avaliarDepois(() => registrarAparelhoNaCentral(cliente, aparelhoId(), segredo())),
    },
    relogio: relogioDoAparelho,
    ids: geradorDeIdDoAparelho,
    voz: criarGravadorDaVozDoNavegador(banco, janela),
    guias: criarLeitorDeGuiasSupabase(cliente),
    conexao,
  });
}
