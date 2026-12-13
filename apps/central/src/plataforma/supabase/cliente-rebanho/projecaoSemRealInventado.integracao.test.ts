import type { Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../../relogio';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase';
import { diaDeHoje } from '../leitorDaRegiaoSupabase.ts';
import { criarLeitoresDaPaginaDoRebanho } from './index.ts';

type FazendaDaProva = { readonly prefixo: string; readonly nome: string };

const SEM_REBANHO: FazendaDaProva = { prefixo: 'a6e50000-0000-4000-8000-0000000', nome: 'Fazenda A6.3 sem rebanho' };
const COM_REBANHO: FazendaDaProva = { prefixo: 'a6e50000-0000-4000-8000-0000001', nome: 'Fazenda A6.3 com rebanho' };
const CABECAS_DO_PLANO = 100;
const CABECAS_REAIS = 40;
const CONSULTOR = 'consultor@maxima.test';

function idDa(fazenda: FazendaDaProva, numero: number): string {
  return `${fazenda.prefixo}${String(numero).padStart(5, '0')}`;
}

function anoDaFazenda(): number {
  return Number(diaDeHoje(relogioDoAparelho).slice(0, 4));
}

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

async function criarFazendaDaProva(cliente: Servico, fazenda: FazendaDaProva): Promise<void> {
  const clienteDoSeed = await cliente
    .from('fazenda')
    .select('cliente_id')
    .eq('id', '5eed0003-0000-4000-8000-000000000002')
    .maybeSingle();
  if (clienteDoSeed.error !== null || clienteDoSeed.data === null) throw new Error('O seed não tem o cliente B.');
  const criada = await cliente.from('fazenda').insert({
    id: idDa(fazenda, 1),
    cliente_id: clienteDoSeed.data.cliente_id,
    nome: fazenda.nome,
    municipio: 'Cuiabá',
    uf: 'MT',
    fuso: 'America/Cuiaba',
  });
  if (criada.error !== null) throw new Error(`Fazenda da prova: ${criada.error.message}`);
  const vinculo = await cliente.from('vinculo_fazenda').insert({
    id: idDa(fazenda, 4),
    usuario_id: await consultorId(cliente),
    fazenda_id: idDa(fazenda, 1),
    papel_vinculo: 'consultor_responsavel',
    origem: 'atribuicao_cliente',
  });
  if (vinculo.error !== null) throw new Error(`Vínculo da prova: ${vinculo.error.message}`);
}

async function categoriaDaVaca(cliente: Servico): Promise<string> {
  const categoria = await cliente
    .from('categoria_animal_vigente')
    .select('id')
    .eq('codigo', 'vaca_com_cria')
    .maybeSingle();
  if (categoria.error !== null || categoria.data === null) throw new Error('Sem categoria vaca_com_cria.');
  return categoria.data.id;
}

async function publicarPan(cliente: Servico, fazenda: FazendaDaProva): Promise<void> {
  const FAZENDA = idDa(fazenda, 1);
  const DOCUMENTO = idDa(fazenda, 2);
  const VERSAO = idDa(fazenda, 3);
  const ano = anoDaFazenda();
  const documento = await cliente
    .from('documento')
    .insert({ id: DOCUMENTO, fazenda_id: FAZENDA, tipo: 'pan', ano, estado: 'rascunho' });
  if (documento.error !== null) throw new Error(`Documento PAN: ${documento.error.message}`);
  const versao = await cliente.from('documento_versao').insert({
    id: VERSAO,
    fazenda_id: FAZENDA,
    documento_id: DOCUMENTO,
    numero: 1,
    estado: 'rascunho',
    regra_versao: '1.0.0',
    resumo_impacto: `PAN da prova A6.3 · ${fazenda.nome}`,
  });
  if (versao.error !== null) throw new Error(`Versão PAN: ${versao.error.message}`);
  const categoriaId = await categoriaDaVaca(cliente);
  const itens = Array.from({ length: 12 }, (_valor, indice) => ({
    id: idDa(fazenda, 100 + indice),
    fazenda_id: FAZENDA,
    documento_versao_id: VERSAO,
    categoria_id: categoriaId,
    mes: indice + 1,
    cabecas: CABECAS_DO_PLANO,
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

async function criarLoteReal(cliente: Servico, fazenda: FazendaDaProva): Promise<void> {
  const FAZENDA = idDa(fazenda, 1);
  const ano = anoDaFazenda();
  const criadoEm = `${String(ano - 1)}-12-01`;
  const composicao = { categoria_id: await categoriaDaVaca(cliente), sexo: 'femea', era: `${String(ano - 5)}-01-01` };
  const evento = await cliente.from('evento').insert({
    id: idDa(fazenda, 5),
    fazenda_id: FAZENDA,
    tipo: 'lote_criado',
    dia_fato: criadoEm,
    registrado_em: `${criadoEm}T12:00:00.000Z`,
    autor_id: await consultorId(cliente),
    origem: 'central',
    payload: { codigo: 'L-0001', nome: 'Vacas da prova', local_tipo: 'pasto', local_id: idDa(fazenda, 6) },
    payload_versao: 1,
    situacao: 'aceito',
    regra_versao: '1.0.0',
  });
  if (evento.error !== null) throw new Error(`Evento do lote: ${evento.error.message}`);
  const lote = await cliente.from('lote').insert({
    id: idDa(fazenda, 7),
    fazenda_id: FAZENDA,
    codigo: 'L-0001',
    nome: 'Vacas da prova',
    local_tipo: 'pasto',
    local_id: idDa(fazenda, 6),
    criado_por_evento_id: idDa(fazenda, 5),
    criado_em: `${criadoEm}T12:00:00.000Z`,
  });
  if (lote.error !== null) throw new Error(`Lote da prova: ${lote.error.message}`);
  const linha = await cliente.from('lote_composicao').insert({
    id: idDa(fazenda, 8),
    fazenda_id: FAZENDA,
    lote_id: idDa(fazenda, 7),
    ...composicao,
    cabecas: CABECAS_REAIS,
  });
  if (linha.error !== null) throw new Error(`Composição do lote: ${linha.error.message}`);
}

async function lerProjecao(cliente: ClienteSupabase, fazenda: FazendaDaProva) {
  const leitores = criarLeitoresDaPaginaDoRebanho(cliente, relogioDoAparelho);
  if (leitores.projecao === undefined) throw new Error('Leitor da projeção não ligado.');
  return valorOk(await leitores.projecao(idDa(fazenda, 1))).conteudo;
}

afterAll(async () => {
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

describe('A6.3 · a projeção não mostra o planejado como real', () => {
  let cliente: ClienteSupabase;

  beforeAll(async () => {
    const banco = servico();
    await criarFazendaDaProva(banco, SEM_REBANHO);
    await publicarPan(banco, SEM_REBANHO);
    await criarFazendaDaProva(banco, COM_REBANHO);
    await publicarPan(banco, COM_REBANHO);
    await criarLoteReal(banco, COM_REBANHO);
    cliente = await entrarComo(CONSULTOR);
  });

  it('DIAGNOSTICO', async () => {
    const banco = servico();
    const ler = async (c: ClienteSupabase | Servico, fazenda: FazendaDaProva) => ({
      documentos: (await c.from('documento').select('id, tipo, ano, versao_publicada_id').eq('fazenda_id', idDa(fazenda, 1))).data,
      versoes: (await c.from('documento_versao').select('id, estado').eq('fazenda_id', idDa(fazenda, 1))).data,
      plano: (await c.from('pan_rebanho_planejado').select('mes, cabecas, categoria_animal (codigo, nome)').eq('fazenda_id', idDa(fazenda, 1))).data?.length,
      vinculos: (await c.from('vinculo_fazenda').select('papel_vinculo').eq('fazenda_id', idDa(fazenda, 1))).data,
    });
    expect({
      semConsultor: await ler(cliente, SEM_REBANHO),
      semServico: await ler(banco, SEM_REBANHO),
      comConsultor: await ler(cliente, COM_REBANHO),
      projecaoSem: (await lerProjecao(cliente, SEM_REBANHO)).serie.map((p) => p.original),
    }).toEqual({});
  });

  it('os meses sem rebanho real saem como sem base, nunca com o total do plano', async () => {
    const projecao = await lerProjecao(cliente, SEM_REBANHO);
    expect(projecao.serie.map(({ origem, atual, original }) => ({ origem, atual, original }))).toEqual(
      Array.from({ length: 12 }, () => ({ origem: 'sem-base', atual: null, original: CABECAS_DO_PLANO })),
    );
    expect(projecao.categorias.length).toBeGreaterThan(0);
  });

  it('com rebanho real, janeiro mostra as 40 cabeças apuradas contra as 100 do plano, e a diferença é de verdade', async () => {
    const projecao = await lerProjecao(cliente, COM_REBANHO);
    expect(projecao.serie[0]).toMatchObject({ atual: CABECAS_REAIS, original: CABECAS_DO_PLANO, origem: 'real' });
    const passados = projecao.serie.slice(0, projecao.mesAtual + 1);
    expect(passados.every((ponto) => ponto.origem === 'real' && ponto.atual === CABECAS_REAIS)).toBe(true);
    expect(passados.every((ponto) => ponto.atual !== ponto.original)).toBe(true);
    const futuros = projecao.serie.slice(projecao.mesAtual + 1);
    expect(futuros.every((ponto) => ponto.origem === 'reprojetado')).toBe(true);
  });
});
