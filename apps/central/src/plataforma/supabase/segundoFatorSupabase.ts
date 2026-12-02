import { isAuthApiError, isAuthRetryableFetchError, type AMREntry } from '@supabase/supabase-js';
import { falha, paraInstante, sucesso, type Instante } from '@central/dominio';
import type { ErroDeCodigo, FalhaDeConexao, SegundoFator } from '@central/aplicacao';
import { umaChamadaPorVez } from '../umaChamadaPorVez';
import type { ClienteSupabase } from './clienteSupabase';

const EMISSOR_NO_APP_AUTENTICADOR = 'Central Máxima';
const MILISSEGUNDOS_POR_SEGUNDO = 1000;
const STATUS_SEM_RESPOSTA = 0;
const NOVAS_TENTATIVAS_SE_OUTRA_ABA_LIGOU_JUNTO = 1;
const ERROS_DE_CODIGO = new Set(['mfa_verification_failed', 'mfa_challenge_expired', 'invalid_credentials']);

function traduzirFalha(erro: unknown): FalhaDeConexao {
  return isAuthRetryableFetchError(erro) ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' };
}

function traduzirErroDeCodigo(erro: unknown): ErroDeCodigo {
  if (isAuthApiError(erro) && erro.code !== undefined && ERROS_DE_CODIGO.has(erro.code)) {
    return { codigo: 'codigo_errado' };
  }
  return traduzirFalha(erro);
}

function traduzirFalhaDoBanco(status: number): FalhaDeConexao {
  return status === STATUS_SEM_RESPOSTA ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' };
}

function ehEntradaComHora(metodo: AMREntry | string): metodo is AMREntry {
  return typeof metodo !== 'string';
}

function ultimaConfirmacaoDoAutenticador(metodos: ReadonlyArray<AMREntry | string>): Instante | undefined {
  const horarios = metodos
    .filter(ehEntradaComHora)
    .filter((metodo) => metodo.method === 'totp')
    .map((metodo) => metodo.timestamp * MILISSEGUNDOS_POR_SEGUNDO);
  return horarios.length === 0 ? undefined : paraInstante(Math.max(...horarios));
}

function criarLerEstado(cliente: ClienteSupabase): SegundoFator['lerEstado'] {
  return async () => {
    const fatores = await cliente.auth.mfa.listFactors();
    if (fatores.error !== null) return falha(traduzirFalha(fatores.error));
    const nivel = await cliente.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel.error !== null) return falha(traduzirFalha(nivel.error));
    return sucesso({
      fatorConfirmadoId: fatores.data.totp[0]?.id,
      confirmadoEm:
        nivel.data.currentLevel === 'aal2'
          ? ultimaConfirmacaoDoAutenticador(nivel.data.currentAuthenticationMethods)
          : undefined,
    });
  };
}

async function desligarFatoresPendentes(cliente: ClienteSupabase): Promise<FalhaDeConexao | undefined> {
  const fatores = await cliente.auth.mfa.listFactors();
  if (fatores.error !== null) return traduzirFalha(fatores.error);
  const pendentes = fatores.data.all.filter((fator) => fator.factor_type === 'totp' && fator.status === 'unverified');
  for (const pendente of pendentes) {
    const remocao = await cliente.auth.mfa.unenroll({ factorId: pendente.id });
    if (remocao.error !== null) return traduzirFalha(remocao.error);
  }
  return undefined;
}

function ehConflitoDeNome(erro: unknown): boolean {
  return isAuthApiError(erro) && erro.code === 'mfa_factor_name_conflict';
}

async function ligarNovoFator(cliente: ClienteSupabase, tentativasQueRestam: number) {
  const falhaAoLimpar = await desligarFatoresPendentes(cliente);
  if (falhaAoLimpar !== undefined) return falha(falhaAoLimpar);
  const { data, error } = await cliente.auth.mfa.enroll({ factorType: 'totp', issuer: EMISSOR_NO_APP_AUTENTICADOR });
  if (error === null) return sucesso({ fatorId: data.id, qrCode: data.totp.qr_code, segredo: data.totp.secret });
  if (ehConflitoDeNome(error) && tentativasQueRestam > 0) return ligarNovoFator(cliente, tentativasQueRestam - 1);
  return falha(traduzirFalha(error));
}

function criarIniciarConfiguracao(cliente: ClienteSupabase): SegundoFator['iniciarConfiguracao'] {
  return umaChamadaPorVez(() => ligarNovoFator(cliente, NOVAS_TENTATIVAS_SE_OUTRA_ABA_LIGOU_JUNTO));
}

export function criarSegundoFatorSupabase(cliente: ClienteSupabase) {
  return {
    lerEstado: criarLerEstado(cliente),
    iniciarConfiguracao: criarIniciarConfiguracao(cliente),
    confirmarCodigo: async (fatorId, codigo) => {
      const { error } = await cliente.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo });
      return error === null ? sucesso(null) : falha(traduzirErroDeCodigo(error));
    },
    gerarCodigosDeReserva: async () => {
      const { data, error, status } = await cliente.rpc('gerar_codigos_de_reserva');
      return error === null ? sucesso(data) : falha(traduzirFalhaDoBanco(status));
    },
    usarCodigoDeReserva: async (codigo) => {
      const { data, error, status } = await cliente.rpc('usar_codigo_de_reserva', { p_codigo: codigo });
      if (error !== null) return falha(traduzirFalhaDoBanco(status));
      return data ? sucesso(null) : falha({ codigo: 'codigo_errado' });
    },
  } satisfies SegundoFator;
}
