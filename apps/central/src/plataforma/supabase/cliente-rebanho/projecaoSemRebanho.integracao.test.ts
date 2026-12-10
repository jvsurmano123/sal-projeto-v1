import type { Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../../relogio';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase';
import { criarLeitoresDaPaginaDoRebanho } from './index.ts';

const FAZENDA_SEM_REBANHO = 'a6e50000-0000-4000-8000-000000000001';
const DOCUMENTO = 'a6e50000-0000-4000-8000-000000000002';
const VERSAO = 'a6e50000-0000-4000-8000-000000000003';
const VINCULO = 'a6e50000-0000-4000-8000-000000000004';
const CONSULTOR = 'consultor@maxima.test';

type Servico = SupabaseClient<Database, 'central'>;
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
    friendlyName: `integracao-projecao-${String(relogioDoAparelho.agora())}`,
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

async function consultorId(cliente: Servico): Promise<string> {
  const { data, error } = await cliente.auth.admin.listUsers();
  if (error !== null) throw new Error(`Usuários do seed: ${error.message}`);
  const consultor = data.users.find((usuario) => usuario.email === CONSULTOR);
  if (consultor === undefined) throw new Error('O seed não tem o consultor.');
  return consultor.id;
}

async function criarFazendaDaProva(cliente: Servico): Promise<void> {
  const clienteDoSeed = await cliente
    .from('fazenda')
    .select('cliente_id')
    .eq('id', '5eed0003-0000-4000-8000-000000000002')
    .maybeSingle();
  if (clienteDoSeed.error !== null || clienteDoSeed.data === null) throw new Error('O seed não tem o cliente B.');
  const criada = await cliente.from('fazenda').insert({
    id: FAZENDA_SEM_REBANHO,
    cliente_id: clienteDoSeed.data.cliente_id,
    nome: 'Fazenda A6.3 sem rebanho',
    municipio: 'Cuiabá',
    uf: 'MT',
    fuso: 'America/Cuiaba',
  });
  if (criada.error !== null) throw new Error(`Fazenda da prova: ${criada.error.message}`);
  const vinculo = await cliente.from('vinculo_fazenda').insert({
    id: VINCULO,
    usuario_id: await consultorId(cliente),
    fazenda_id: FAZENDA_SEM_REBANHO,
    papel_vinculo: 'consultor_responsavel',
    origem: 'atribuicao_cliente',
  });
  if (vinculo.error !== null) throw new Error(`Vínculo da prova: ${vinculo.error.message}`);
}

async function publicarPan(cliente: Servico): Promise<void> {
  const categoria = await cliente
    .from('categoria_animal_vigente')
    .select('id')
    .eq('codigo', 'vaca_com_cria')
    .maybeSingle();
  if (categoria.error !== null || categoria.data === null) throw new Error('Sem categoria vaca_com_cria.');
  const ano = new Date(relogioDoAparelho.agora()).getUTCFullYear();
  const documento = await cliente
    .from('documento')
    .insert({ id: DOCUMENTO, fazenda_id: FAZENDA_SEM_REBANHO, tipo: 'pan', ano, estado: 'rascunho' });
  if (documento.error !== null) throw new Error(`Documento PAN: ${documento.error.message}`);
  const versao = await cliente.from('documento_versao').insert({
    id: VERSAO,
    fazenda_id: FAZENDA_SEM_REBANHO,
    documento_id: DOCUMENTO,
    numero: 1,
    estado: 'rascunho',
    regra_versao: '1.0.0',
    resumo_impacto: 'PAN da prova A6.3',
  });
  if (versao.error !== null) throw new Error(`Versão PAN: ${versao.error.message}`);
  const categoriaId = categoria.data.id;
  const itens = Array.from({ length: 12 }, (_valor, indice) => ({
    id: `a6e50000-0000-4000-8000-${String(100 + indice).padStart(12, '0')}`,
    fazenda_id: FAZENDA_SEM_REBANHO,
    documento_versao_id: VERSAO,
    categoria_id: categoriaId,
    mes: indice + 1,
    cabecas: 100,
  }));
  const rebanho = await cliente.from('pan_rebanho_planejado').insert(itens);
  if (rebanho.error !== null) throw new Error(`Rebanho do PAN: ${rebanho.error.message}`);
  const publicada = await cliente
    .from('documento_versao')
    .update({
      estado: 'publicada',
      vigente_desde: `${String(ano)}-01-01`,
      publicado_por: await consultorId(cliente),
      publicado_em: '2026-01-01T12:00:00.000Z',
    })
    .eq('id', VERSAO);
  if (publicada.error !== null) throw new Error(`Publicação da versão: ${publicada.error.message}`);
  const marcado = await cliente
    .from('documento')
    .update({ estado: 'publicado', versao_publicada_id: VERSAO })
    .eq('id', DOCUMENTO);
  if (marcado.error !== null) throw new Error(`Publicação do PAN: ${marcado.error.message}`);
}

afterAll(async () => {
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

describe('A6.3 · sem rebanho apurado, a projeção não mostra o planejado como real', () => {
  let cliente: ClienteSupabase;

  beforeAll(async () => {
    const banco = servico();
    await criarFazendaDaProva(banco);
    await publicarPan(banco);
    cliente = await entrarComo(CONSULTOR);
  });

  it('os meses sem rebanho real saem como sem base, nunca com o total do plano', async () => {
    const leitores = criarLeitoresDaPaginaDoRebanho(cliente, relogioDoAparelho);
    if (leitores.projecao === undefined) throw new Error('Leitor da projeção não ligado.');
    const projecao = valorOk(await leitores.projecao(FAZENDA_SEM_REBANHO)).conteudo;
    expect(projecao.serie).toHaveLength(12);
    expect(projecao.serie.every((ponto) => ponto.origem === 'sem-base')).toBe(true);
    expect(projecao.serie.every((ponto) => ponto.atual === null)).toBe(true);
    expect(projecao.serie.some((ponto) => ponto.original > 0)).toBe(true);
    expect(projecao.serie.some((ponto) => ponto.atual === ponto.original)).toBe(false);
    expect(projecao.categorias.length).toBeGreaterThan(0);
  });
});
