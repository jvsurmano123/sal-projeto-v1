import type { Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarLeitorDaCarteiraSupabase } from './leitorDaCarteiraSupabase';

const FAZENDA_DO_CONSULTOR_A = '5eed0003-0000-4000-8000-000000000001';
const CONSULTOR_A = 'consultor@maxima.test';
const NOTA_SEM_SATISFACAO = 47;
const NOTA_COMPLETA = 88;
const AREAS = { nutricao: 'vermelho', pastagem: 'amarelo', sanidade: 'verde', rebanho: 'sem_base', rotina: 'verde' };

type Servico = SupabaseClient<Database, 'central'>;
type Tabelas = Database['central']['Tables'];
type SaudeDoConsultor = Tabelas['saude_do_cliente']['Insert'];
type SaudeCompleta = Tabelas['saude_do_cliente_completa']['Insert'];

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

async function entrarComo(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-carteira-${String(relogioDoAparelho.agora())}`,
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

function valorOk<T>(resultado: { ok: true; valor: T } | { ok: false; erro: unknown }): T {
  if (!resultado.ok) throw new Error(`Leitura falhou: ${JSON.stringify(resultado.erro)}`);
  return resultado.valor;
}

async function clienteDaFazenda(banco: Servico): Promise<string> {
  const { data, error } = await banco
    .from('fazenda')
    .select('cliente_id')
    .eq('id', FAZENDA_DO_CONSULTOR_A)
    .maybeSingle();
  if (error !== null || data === null) throw new Error('O seed não tem a fazenda do consultor A.');
  return data.cliente_id;
}

async function saudeDoConsultorAntes(banco: Servico): Promise<SaudeDoConsultor | null> {
  const { data, error } = await banco
    .from('saude_do_cliente')
    .select(
      'fazenda_id, cliente_id, situacao, nota_sem_satisfacao, faixa_sem_satisfacao, areas, componentes, regra_versao, calculado_em',
    )
    .eq('fazenda_id', FAZENDA_DO_CONSULTOR_A)
    .maybeSingle();
  if (error !== null) throw new Error(`Saúde do consultor antes da prova: ${error.message}`);
  return data;
}

async function saudeCompletaAntes(banco: Servico): Promise<SaudeCompleta | null> {
  const { data, error } = await banco
    .from('saude_do_cliente_completa')
    .select('fazenda_id, cliente_id, situacao, nota, faixa, areas, componentes, regra_versao, assinatura, calculado_em')
    .eq('fazenda_id', FAZENDA_DO_CONSULTOR_A)
    .maybeSingle();
  if (error !== null) throw new Error(`Saúde completa antes da prova: ${error.message}`);
  return data;
}

function saudesDaProva(clienteId: string): { readonly consultor: SaudeDoConsultor; readonly completa: SaudeCompleta } {
  const calculadoEm = new Date(relogioDoAparelho.agora()).toISOString();
  return {
    consultor: {
      fazenda_id: FAZENDA_DO_CONSULTOR_A,
      cliente_id: clienteId,
      situacao: 'calculada',
      nota_sem_satisfacao: NOTA_SEM_SATISFACAO,
      faixa_sem_satisfacao: 'amarelo',
      areas: AREAS,
      componentes: {},
      regra_versao: 'integracao-carteira',
      calculado_em: calculadoEm,
    },
    completa: {
      fazenda_id: FAZENDA_DO_CONSULTOR_A,
      cliente_id: clienteId,
      situacao: 'calculada',
      nota: NOTA_COMPLETA,
      faixa: 'verde',
      areas: AREAS,
      componentes: {},
      regra_versao: 'integracao-carteira',
      assinatura: 'integracao-carteira',
      calculado_em: calculadoEm,
    },
  };
}

function semNota(saude: SaudeDoConsultor): SaudeDoConsultor {
  return { ...saude, situacao: 'sem_nota', nota_sem_satisfacao: null, faixa_sem_satisfacao: 'sem_base', areas: {} };
}

function completaSemNota(saude: SaudeCompleta): SaudeCompleta {
  return {
    ...saude,
    situacao: 'sem_nota',
    nota: null,
    faixa: 'sem_base',
    areas: {},
    assinatura: 'integracao-restaurada',
  };
}

async function gravar(banco: Servico, consultor: SaudeDoConsultor, completa: SaudeCompleta): Promise<void> {
  const doConsultor = await banco.from('saude_do_cliente').upsert(consultor, { onConflict: 'fazenda_id' });
  if (doConsultor.error !== null) throw new Error(`Saúde do consultor: ${doConsultor.error.message}`);
  const comSatisfacao = await banco.from('saude_do_cliente_completa').upsert(completa, { onConflict: 'fazenda_id' });
  if (comSatisfacao.error !== null) throw new Error(`Saúde completa: ${comSatisfacao.error.message}`);
}

describe('D-643 · D-727 · a carteira real lê a nota sem a satisfação', () => {
  let banco: Servico;
  let clienteId: string;
  let anteriorDoConsultor: SaudeDoConsultor | null;
  let anteriorCompleta: SaudeCompleta | null;
  let consultor: ClienteSupabase;

  beforeAll(async () => {
    banco = servico();
    clienteId = await clienteDaFazenda(banco);
    anteriorDoConsultor = await saudeDoConsultorAntes(banco);
    anteriorCompleta = await saudeCompletaAntes(banco);
    const prova = saudesDaProva(clienteId);
    await gravar(banco, prova.consultor, prova.completa);
    consultor = await entrarComo(CONSULTOR_A);
  });

  afterAll(async () => {
    const prova = saudesDaProva(clienteId);
    await gravar(
      banco,
      anteriorDoConsultor ?? semNota(prova.consultor),
      anteriorCompleta ?? completaSemNota(prova.completa),
    );
    await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
  });

  it('a fazenda do consultor vem com a nota sem satisfação, nunca a completa', async () => {
    const leitor = criarLeitorDaCarteiraSupabase(consultor);
    const { data } = await consultor.auth.getUser();
    if (data.user === null) throw new Error('O consultor não tem sessão.');

    const fazendas = valorOk(await leitor.lerFazendasComVinculo(data.user.id));
    const fazenda = fazendas.find((candidata) => candidata.fazendaId === FAZENDA_DO_CONSULTOR_A);
    expect(fazenda?.clienteId).toBe(clienteId);

    const resumo = valorOk(await leitor.lerResumoDaCarteira([FAZENDA_DO_CONSULTOR_A], [clienteId]));
    expect(resumo.saudes).toEqual([
      {
        fazendaId: FAZENDA_DO_CONSULTOR_A,
        clienteId,
        situacao: 'calculada',
        nota: NOTA_SEM_SATISFACAO,
        faixa: 'amarelo',
        areas: AREAS,
      },
    ]);
    expect(resumo.saudes.some((saude) => saude.nota === NOTA_COMPLETA)).toBe(false);
  });

  it('o consultor não lê a saúde completa, nem da própria fazenda', async () => {
    const { data, error } = await consultor
      .from('saude_do_cliente_completa')
      .select('fazenda_id, nota')
      .eq('fazenda_id', FAZENDA_DO_CONSULTOR_A);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});
