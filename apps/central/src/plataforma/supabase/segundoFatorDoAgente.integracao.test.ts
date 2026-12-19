import { createHash, randomBytes } from 'node:crypto';
import type { Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';

const CONSULTOR = 'consultor@maxima.test';
const VAQUEIRO = 'vaqueiro@serradourada.test';
const RETORNO_DO_APP = 'http://127.0.0.1:65530/retorno';
const BYTES_DO_VERIFICADOR = 32;

type Servico = SupabaseClient<Database, 'central'>;
type Tokens = { readonly acesso: string; readonly renovacao: string };
type Reivindicacoes = {
  readonly aal: string | undefined;
  readonly client_id: string | undefined;
  readonly session_id: string | undefined;
};
type Pedido = { readonly autorizacao: string; readonly verificador: string };

const fatores: Array<{ readonly cliente: ClienteSupabase; readonly id: string }> = [];

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

function servico(): Servico {
  return createClient<Database, 'central'>(exigir('API_URL'), exigir('SERVICE_ROLE_KEY'), {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function entrar(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  return cliente;
}

async function entrarComSegundoFator(email: string): Promise<ClienteSupabase> {
  const cliente = await entrar(email);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-agente-${String(relogioDoAparelho.agora())}`,
  });
  if (inscricao.error !== null) throw new Error(`Não ligou o autenticador de ${email}: ${inscricao.error.message}`);
  const confirmacao = await cliente.auth.mfa.challengeAndVerify({
    factorId: inscricao.data.id,
    code: codigoDoAutenticador(inscricao.data.totp.secret, Number(relogioDoAparelho.agora())),
  });
  if (confirmacao.error !== null)
    throw new Error(`Não confirmou o autenticador de ${email}: ${confirmacao.error.message}`);
  fatores.push({ cliente, id: inscricao.data.id });
  return cliente;
}

async function novoApp(nome: string): Promise<string> {
  const { data, error } = await servico().auth.admin.oauth.createClient({
    client_name: `${nome} ${String(relogioDoAparelho.agora())}`,
    redirect_uris: [RETORNO_DO_APP],
    token_endpoint_auth_method: 'none',
  });
  if (error !== null) throw new Error(`Não registrou o app de IA: ${error.message}`);
  return data.client_id;
}

function base64url(bytes: Buffer): string {
  return bytes.toString('base64url');
}

async function pedirAutorizacao(app: string): Promise<Pedido> {
  const verificador = base64url(randomBytes(BYTES_DO_VERIFICADOR));
  const desafio = base64url(createHash('sha256').update(verificador).digest());
  const endereco = new URL(`${exigir('API_URL')}/auth/v1/oauth/authorize`);
  endereco.searchParams.set('client_id', app);
  endereco.searchParams.set('redirect_uri', RETORNO_DO_APP);
  endereco.searchParams.set('response_type', 'code');
  endereco.searchParams.set('code_challenge', desafio);
  endereco.searchParams.set('code_challenge_method', 'S256');
  const resposta = await fetch(endereco, { redirect: 'manual', headers: { apikey: exigir('ANON_KEY') } });
  const destino = resposta.headers.get('location') ?? '';
  const autorizacao = destino === '' ? null : new URL(destino).searchParams.get('authorization_id');
  if (autorizacao === null) throw new Error(`O pedido de autorização não chegou ao consentimento: ${destino}`);
  return { autorizacao, verificador };
}

async function aprovar(sessao: ClienteSupabase, autorizacao: string): Promise<string> {
  const detalhes = await sessao.auth.oauth.getAuthorizationDetails(autorizacao);
  if (detalhes.error !== null) throw new Error(`Não leu o pedido de autorização: ${detalhes.error.message}`);
  let retorno = 'redirect_url' in detalhes.data ? detalhes.data.redirect_url : '';
  if ('authorization_id' in detalhes.data) {
    const aprovado = await sessao.auth.oauth.approveAuthorization(autorizacao, { skipBrowserRedirect: true });
    if (aprovado.error !== null) throw new Error(`Não aprovou: ${aprovado.error.message}`);
    retorno = aprovado.data.redirect_url;
  }
  const codigo = new URL(retorno).searchParams.get('code');
  if (codigo === null) throw new Error(`A aprovação não devolveu o código: ${retorno}`);
  return codigo;
}

function textoDe(objeto: unknown, chave: string): string | undefined {
  if (typeof objeto !== 'object' || objeto === null || !(chave in objeto)) return undefined;
  const valor: unknown = Reflect.get(objeto, chave);
  return typeof valor === 'string' ? valor : undefined;
}

async function pedirTokens(corpo: Record<string, string>): Promise<Tokens> {
  const resposta = await fetch(`${exigir('API_URL')}/auth/v1/oauth/token`, {
    method: 'POST',
    headers: { apikey: exigir('ANON_KEY'), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(corpo),
  });
  const json: unknown = await resposta.json();
  const acesso = textoDe(json, 'access_token');
  const renovacao = textoDe(json, 'refresh_token');
  if (acesso === undefined || renovacao === undefined) {
    throw new Error(`O token do agente não veio: ${String(resposta.status)} ${JSON.stringify(json)}`);
  }
  return { acesso, renovacao };
}

async function conectar(
  sessao: ClienteSupabase,
  app: string,
  antesDeAprovar: (autorizacao: string) => Promise<void> = () => Promise.resolve(),
): Promise<Tokens> {
  const pedido = await pedirAutorizacao(app);
  await antesDeAprovar(pedido.autorizacao);
  const codigo = await aprovar(sessao, pedido.autorizacao);
  return pedirTokens({
    grant_type: 'authorization_code',
    code: codigo,
    redirect_uri: RETORNO_DO_APP,
    client_id: app,
    code_verifier: pedido.verificador,
  });
}

function renovar(app: string, tokens: Tokens): Promise<Tokens> {
  return pedirTokens({ grant_type: 'refresh_token', refresh_token: tokens.renovacao, client_id: app });
}

function reivindicacoes(token: string): Reivindicacoes {
  const [, carga = ''] = token.split('.');
  const json: unknown = JSON.parse(Buffer.from(carga, 'base64url').toString('utf8'));
  return {
    aal: textoDe(json, 'aal'),
    client_id: textoDe(json, 'client_id'),
    session_id: textoDe(json, 'session_id'),
  };
}

function agente(tokens: Tokens): ClienteSupabase {
  return createClient<Database, 'central'>(exigir('API_URL'), exigir('ANON_KEY'), {
    db: { schema: 'central' },
    accessToken: () => Promise.resolve(tokens.acesso),
  });
}

async function confirmarComSegundoFator(sessao: ClienteSupabase, autorizacao: string): Promise<void> {
  const { error } = await sessao.rpc('confirmar_conexao_de_agente', { p_autorizacao: autorizacao });
  if (error !== null) throw new Error(`A confirmação com o segundo fator falhou: ${error.message}`);
}

async function cumpreOSegundoFator(cliente: ClienteSupabase): Promise<boolean> {
  const { data, error } = await cliente.rpc('sessao_cumpre_o_segundo_fator');
  if (error !== null) throw new Error(`Não conferiu o segundo fator: ${error.message}`);
  return data;
}

async function vincular(cliente: ClienteSupabase): Promise<boolean> {
  const { data, error } = await cliente.rpc('vincular_sessao_do_agente');
  if (error !== null) throw new Error(`Não vinculou a sessão do agente: ${error.message}`);
  return data;
}

async function fazendasQueVe(cliente: ClienteSupabase): Promise<string[]> {
  const { data, error } = await cliente.from('fazenda').select('id').order('id');
  if (error !== null) throw new Error(`Não leu as fazendas: ${error.message}`);
  return data.map((linha) => linha.id);
}

describe('D-1048 · segundo fator da equipe Máxima no token OAuth do agente', () => {
  let consultor: ClienteSupabase;

  beforeAll(async () => {
    consultor = await entrarComSegundoFator(CONSULTOR);
  });

  afterAll(async () => {
    await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
  });

  it('o token do agente sai aal1, com o app e a sessão, mesmo aprovado numa sessão aal2', async () => {
    const app = await novoApp('Agente aal');
    const tokens = await conectar(consultor, app);
    const claims = reivindicacoes(tokens.acesso);

    expect(claims.aal).toBe('aal1');
    expect(claims.client_id).toBe(app);
    expect(claims.session_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('sem a confirmação com o segundo fator, o agente da equipe Máxima não lê nada', async () => {
    const app = await novoApp('Agente sem confirmação');
    const doAgente = agente(await conectar(consultor, app));

    expect(await vincular(doAgente)).toBe(false);
    expect(await cumpreOSegundoFator(doAgente)).toBe(false);
    expect(await fazendasQueVe(doAgente)).toEqual([]);
  });

  it('com a confirmação, o agente lê o mesmo que a pessoa e continua valendo depois de renovar', async () => {
    const app = await novoApp('Agente confirmado');
    const tokens = await conectar(consultor, app, (autorizacao) => confirmarComSegundoFator(consultor, autorizacao));
    const doAgente = agente(tokens);

    expect(await vincular(doAgente)).toBe(true);
    expect(await cumpreOSegundoFator(doAgente)).toBe(true);
    const daPessoa = await fazendasQueVe(consultor);
    expect(daPessoa.length).toBeGreaterThan(0);
    expect(await fazendasQueVe(doAgente)).toEqual(daPessoa);

    const renovados = await renovar(app, tokens);
    expect(reivindicacoes(renovados.acesso).session_id).toBe(reivindicacoes(tokens.acesso).session_id);
    expect(await cumpreOSegundoFator(agente(renovados))).toBe(true);
  });

  it('uma confirmação vale para uma sessão só, também quando o app já tinha consentimento', async () => {
    const app = await novoApp('Agente uma sessão');
    const confirmar = (autorizacao: string) => confirmarComSegundoFator(consultor, autorizacao);
    const primeira = agente(await conectar(consultor, app, confirmar));
    expect(await vincular(primeira)).toBe(true);

    const semNovaConfirmacao = agente(await conectar(consultor, app));
    expect(await vincular(semNovaConfirmacao)).toBe(false);
    expect(await cumpreOSegundoFator(semNovaConfirmacao)).toBe(false);

    const comNovaConfirmacao = agente(await conectar(consultor, app, confirmar));
    expect(await vincular(comNovaConfirmacao)).toBe(true);
    expect(await cumpreOSegundoFator(comNovaConfirmacao)).toBe(true);
  });

  it('só a sessão do app com o segundo fator confirma; a sessão aal1 e o próprio agente são recusados', async () => {
    const semSegundoFator = await entrar(CONSULTOR);
    const app = await novoApp('Agente recusado');
    const pedido = await pedirAutorizacao(app);

    const pelaSessaoAal1 = await semSegundoFator.rpc('confirmar_conexao_de_agente', {
      p_autorizacao: pedido.autorizacao,
    });
    expect(pelaSessaoAal1.error?.message).toContain('confirme o código do autenticador');

    const doAgente = agente(
      await conectar(consultor, app, (autorizacao) => confirmarComSegundoFator(consultor, autorizacao)),
    );
    const outroPedido = await pedirAutorizacao(app);
    const peloAgente = await doAgente.rpc('confirmar_conexao_de_agente', { p_autorizacao: outroPedido.autorizacao });
    expect(peloAgente.error?.message).toContain('um agente não confirma a própria conexão');
  });

  it('quem é da fazenda usa o agente sem confirmação, com o mesmo alcance do app', async () => {
    const vaqueiro = await entrar(VAQUEIRO);
    const app = await novoApp('Agente da fazenda');
    const doAgente = agente(await conectar(vaqueiro, app));

    expect(await cumpreOSegundoFator(doAgente)).toBe(true);
    const daPessoa = await fazendasQueVe(vaqueiro);
    expect(daPessoa.length).toBeGreaterThan(0);
    expect(await fazendasQueVe(doAgente)).toEqual(daPessoa);
  });
});
