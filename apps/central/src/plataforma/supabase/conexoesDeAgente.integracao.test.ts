import { createHash, randomBytes } from 'node:crypto';
import { criarAbrirPedidoDeConexao } from '@central/aplicacao';
import type { Database } from '@central/contratos';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarConexoesDeAgenteSupabase } from './conexoesDeAgenteSupabase';

const CONSULTOR = 'consultor@maxima.test';
const RETORNO_DO_APP = 'http://127.0.0.1:65531/retorno';
const BYTES_DO_VERIFICADOR = 32;

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

async function novoApp(nome: string): Promise<string> {
  const servico = createClient<Database, 'central'>(exigir('API_URL'), exigir('SERVICE_ROLE_KEY'), {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await servico.auth.admin.oauth.createClient({
    client_name: nome,
    redirect_uris: [RETORNO_DO_APP],
    token_endpoint_auth_method: 'none',
  });
  if (error !== null) throw new Error(`Não registrou o app de IA: ${error.message}`);
  return data.client_id;
}

async function pedirAutorizacao(app: string): Promise<string> {
  const verificador = randomBytes(BYTES_DO_VERIFICADOR).toString('base64url');
  const endereco = new URL(`${exigir('API_URL')}/auth/v1/oauth/authorize`);
  endereco.searchParams.set('client_id', app);
  endereco.searchParams.set('redirect_uri', RETORNO_DO_APP);
  endereco.searchParams.set('response_type', 'code');
  endereco.searchParams.set('code_challenge', createHash('sha256').update(verificador).digest('base64url'));
  endereco.searchParams.set('code_challenge_method', 'S256');
  const resposta = await fetch(endereco, { redirect: 'manual', headers: { apikey: exigir('ANON_KEY') } });
  const autorizacao = new URL(resposta.headers.get('location') ?? 'http://sem.destino').searchParams.get(
    'authorization_id',
  );
  if (autorizacao === null) throw new Error('O pedido de autorização não chegou ao consentimento.');
  return autorizacao;
}

describe('D-1047 · D-1048 · conexões de agente contra o Auth local', () => {
  let consultor: ClienteSupabase;
  let fator = '';

  beforeAll(async () => {
    consultor = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
    const entrada = await consultor.auth.signInWithPassword({ email: CONSULTOR, password: SENHA_LOCAL_DO_SEED });
    if (entrada.error !== null) throw new Error(`Não entrou: ${entrada.error.message}`);
    const inscricao = await consultor.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `integracao-conexoes-${String(relogioDoAparelho.agora())}`,
    });
    if (inscricao.error !== null) throw new Error(`Não ligou o autenticador: ${inscricao.error.message}`);
    fator = inscricao.data.id;
    const confirmacao = await consultor.auth.mfa.challengeAndVerify({
      factorId: fator,
      code: codigoDoAutenticador(inscricao.data.totp.secret, Number(relogioDoAparelho.agora())),
    });
    if (confirmacao.error !== null) throw new Error(`Não confirmou: ${confirmacao.error.message}`);
  });

  afterAll(async () => {
    if (fator !== '') await consultor.auth.mfa.unenroll({ factorId: fator });
  });

  it('abre o pedido com o segundo fator, aprova, lista o app e desliga', async () => {
    const nome = `Agente das conexões ${String(relogioDoAparelho.agora())}`;
    const app = await novoApp(nome);
    const { pedidosDeConexao, appsConectados } = criarConexoesDeAgenteSupabase(consultor);
    const autorizacao = await pedirAutorizacao(app);

    expect(await pedidosDeConexao.nivelDaSessao()).toBe('aal2');
    const aberto = await criarAbrirPedidoDeConexao({ pedidosDeConexao })(autorizacao);
    expect(aberto).toEqual({
      ok: true,
      valor: { tipo: 'perguntar', app: { id: app, nome, site: null }, retorno: RETORNO_DO_APP },
    });

    const decidido = await pedidosDeConexao.decidir(autorizacao, 'aprovar');
    expect(decidido.ok && new URL(decidido.valor).searchParams.get('code')).toBeTruthy();

    const listados = await appsConectados.listar();
    expect(listados.ok && listados.valor.map((conectado) => conectado.app.id)).toContain(app);

    expect(await appsConectados.desligar(app)).toEqual({ ok: true, valor: null });
    const depois = await appsConectados.listar();
    expect(depois.ok && depois.valor.map((conectado) => conectado.app.id)).not.toContain(app);
  });

  it('pedido que não existe: pedido_vencido, sem confirmar nada', async () => {
    const { pedidosDeConexao } = criarConexoesDeAgenteSupabase(consultor);
    expect(await criarAbrirPedidoDeConexao({ pedidosDeConexao })('pedido-que-nao-existe')).toEqual({
      ok: false,
      erro: { codigo: 'pedido_vencido' },
    });
  });
});
