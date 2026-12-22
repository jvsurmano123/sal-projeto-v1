import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { falha, sucesso } from '@central/dominio';
import type { Autenticador, ErroDeEntrarComEmail } from '@central/aplicacao';
import type { ClienteSupabase } from './clienteSupabase';
import { CHAVE_DA_SESSAO_ABERTA, encerrarSessaoNoAparelho, pessoaDaSessaoGuardada } from './sessaoGuardada.ts';

export { CHAVE_DA_SESSAO_ABERTA };

const STATUS_DE_PEDIDO_RECUSADO = 400;

export type MarcadorDeSessao = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function traduzirErroDeEntrar(erro: unknown): ErroDeEntrarComEmail {
  if (isAuthRetryableFetchError(erro)) return { codigo: 'sem_conexao' };
  if (isAuthApiError(erro) && (erro.code === 'invalid_credentials' || erro.status === STATUS_DE_PEDIDO_RECUSADO)) {
    return { codigo: 'credenciais_invalidas' };
  }
  return { codigo: 'falha_no_servidor' };
}

function criarEntrarComEmail(cliente: ClienteSupabase, marcador: MarcadorDeSessao): Autenticador['entrarComEmail'] {
  return async (email, senha) => {
    const { data, error } = await cliente.auth.signInWithPassword({ email, password: senha });
    if (error !== null) return falha(traduzirErroDeEntrar(error));
    marcador.setItem(CHAVE_DA_SESSAO_ABERTA, data.user.id);
    return sucesso({ usuarioId: data.user.id });
  };
}

function criarLerSessao(cliente: ClienteSupabase, marcador: MarcadorDeSessao): Autenticador['lerSessao'] {
  return async () => {
    const { data, error } = await cliente.auth.getSession();
    if (data.session !== null) return { tipo: 'ativa', sessao: { usuarioId: data.session.user.id } };
    if (isAuthRetryableFetchError(error)) return { tipo: 'sem_conexao' };
    if (marcador.getItem(CHAVE_DA_SESSAO_ABERTA) === null) return { tipo: 'sem_sessao' };
    marcador.removeItem(CHAVE_DA_SESSAO_ABERTA);
    return { tipo: 'expirada' };
  };
}

export function criarAutenticadorSupabase(cliente: ClienteSupabase, armazenamento: Storage) {
  const marcador: MarcadorDeSessao = armazenamento;
  return {
    entrarComEmail: criarEntrarComEmail(cliente, marcador),
    lerSessao: criarLerSessao(cliente, marcador),
    sair: () => encerrarSessaoNoAparelho(cliente.auth, armazenamento),
    observarFimDaSessao: (aoTerminar) => {
      const { data } = cliente.auth.onAuthStateChange((evento) => {
        if (evento !== 'SIGNED_OUT' || marcador.getItem(CHAVE_DA_SESSAO_ABERTA) === null) return;
        if (pessoaDaSessaoGuardada(armazenamento) === null) aoTerminar();
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },
  } satisfies Autenticador;
}
