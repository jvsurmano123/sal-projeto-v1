import { randomInt, randomUUID } from 'node:crypto';
import { esquemaDaFormulaGravada, type Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { salvarFormula } from './nucleo/formulaDaFazenda.ts';
import { criarLeitoresDaPaginaDaNutricao } from './nutricaoDaPagina/index.ts';

const CONSULTOR = 'consultor@maxima.test';
const HOJE = '2026-12-20';
type Servico = SupabaseClient<Database, 'central'>;
type LeitorDeFormulas = NonNullable<ReturnType<typeof criarLeitoresDaPaginaDaNutricao>['formulas']>;
type FazendaDoTeste = Record<
  'cli' | 'faz' | 'ret' | 'pas' | 'coc' | 'evt' | 'lot' | 'nuc' | 'sal' | 'vin' | 'cons',
  string
>;
let ids: FazendaDoTeste;
let consultor: ClienteSupabase;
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

async function entrarComoConsultor(): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email: CONSULTOR, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${CONSULTOR}: ${error.message}`);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-formula-${randomUUID()}`,
  });
  if (inscricao.error !== null) throw new Error(`Não ligou o autenticador: ${inscricao.error.message}`);
  const confirmacao = await cliente.auth.mfa.challengeAndVerify({
    factorId: inscricao.data.id,
    code: codigoDoAutenticador(inscricao.data.totp.secret, Number(relogioDoAparelho.agora())),
  });
  if (confirmacao.error !== null) throw new Error(`Não confirmou o autenticador: ${confirmacao.error.message}`);
  fatores.push({ cliente, id: inscricao.data.id });
  return cliente;
}

function leituraDeFormulas(leitores: ReturnType<typeof criarLeitoresDaPaginaDaNutricao>): LeitorDeFormulas {
  if (leitores.formulas === undefined) throw new Error('Leitor de fórmulas não ligado');
  return leitores.formulas;
}

async function inserirEstrutura(servicoDb: Servico, base: FazendaDoTeste): Promise<void> {
  const cnpj = Array.from({ length: 14 }, () => String(randomInt(10))).join('');
  const rCli = await servicoDb.from('cliente').insert({
    id: base.cli,
    nome: `Cliente QA 1ª Fórmula ${base.faz.slice(0, 8)}`,
    cpf_cnpj: cnpj,
    tipo_pessoa: 'juridica',
  });
  if (rCli.error !== null) throw new Error(rCli.error.message);
  const rFaz = await servicoDb.from('fazenda').insert({
    id: base.faz,
    cliente_id: base.cli,
    nome: 'Fazenda Nova QA 1ª Fórmula',
    municipio: 'Cuiabá',
    uf: 'MT',
    fuso: 'America/Cuiaba',
  });
  if (rFaz.error !== null) throw new Error(rFaz.error.message);
  const rVin = await servicoDb.from('vinculo_fazenda').insert({
    id: base.vin,
    usuario_id: base.cons,
    fazenda_id: base.faz,
    papel_vinculo: 'consultor_responsavel',
    origem: 'atribuicao_cliente',
  });
  if (rVin.error !== null) throw new Error(rVin.error.message);
  const rRet = await servicoDb.from('retiro').insert({ id: base.ret, fazenda_id: base.faz, nome: 'Retiro QA' });
  if (rRet.error !== null) throw new Error(rRet.error.message);
  const rPas = await servicoDb.from('pasto').insert({
    id: base.pas,
    fazenda_id: base.faz,
    retiro_id: base.ret,
    nome: 'Pasto QA',
    area_oficial_ha: 10,
  });
  if (rPas.error !== null) throw new Error(rPas.error.message);
  const rCoc = await servicoDb
    .from('cocho')
    .insert({ id: base.coc, fazenda_id: base.faz, pasto_id: base.pas, nome: 'Cocho QA' });
  if (rCoc.error !== null) throw new Error(rCoc.error.message);
  const rEvt = await servicoDb.from('evento').insert({
    id: base.evt,
    fazenda_id: base.faz,
    tipo: 'lote_criado',
    dia_fato: HOJE,
    registrado_em: '2026-12-20T12:00:00.000Z',
    autor_id: base.cons,
    origem: 'api',
    payload: {},
    payload_versao: 1,
    situacao: 'aceito',
    regra_versao: '1.0.0',
  });
  if (rEvt.error !== null) throw new Error(rEvt.error.message);
  const rLot = await servicoDb.from('lote').insert({
    id: base.lot,
    fazenda_id: base.faz,
    codigo: 'L-0001',
    nome: 'Lote QA',
    local_tipo: 'pasto',
    local_id: base.pas,
    criado_por_evento_id: base.evt,
    situacao: 'ativo',
  });
  if (rLot.error !== null) throw new Error(rLot.error.message);
}

async function montarFazendaNova(servicoDb: Servico): Promise<FazendaDoTeste> {
  const consultorDb = await servicoDb.from('usuario').select('id').eq('email', CONSULTOR).single();
  if (consultorDb.error !== null) throw new Error(`Sem consultor do seed: ${consultorDb.error.message}`);
  const base: FazendaDoTeste = {
    cli: randomUUID(),
    faz: randomUUID(),
    ret: randomUUID(),
    pas: randomUUID(),
    coc: randomUUID(),
    evt: randomUUID(),
    lot: randomUUID(),
    nuc: randomUUID(),
    sal: randomUUID(),
    vin: randomUUID(),
    cons: consultorDb.data.id,
  };
  await inserirEstrutura(servicoDb, base);
  const rNuc = await servicoDb
    .from('insumo_fazenda')
    .insert({ id: base.nuc, fazenda_id: base.faz, nome: 'Núcleo QA', tipo: 'nucleo' });
  if (rNuc.error !== null) throw new Error(rNuc.error.message);
  const rSal = await servicoDb
    .from('insumo_fazenda')
    .insert({ id: base.sal, fazenda_id: base.faz, nome: 'Sal QA', tipo: 'ingrediente' });
  if (rSal.error !== null) throw new Error(rSal.error.message);
  return base;
}

async function limparFazenda(servicoDb: Servico): Promise<void> {
  const filtro = ids.faz;
  await servicoDb.from('vinculo_fazenda').delete().eq('fazenda_id', filtro);
  for (const tabela of ['lote_cocho', 'suplemento', 'insumo_fazenda', 'cocho', 'pasto', 'retiro'] as const) {
    await servicoDb.from(tabela).update({ ativo: false }).eq('fazenda_id', filtro);
  }
  await servicoDb.from('lote').update({ situacao: 'encerrado' }).eq('fazenda_id', filtro);
  await servicoDb.from('fazenda').update({ ativa: false }).eq('id', filtro);
  await servicoDb.from('cliente').update({ ativo: false }).eq('id', ids.cli);
}

beforeAll(async () => {
  ids = await montarFazendaNova(servico());
  consultor = await entrarComoConsultor();
});
afterAll(async () => {
  await limparFazenda(servico());
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

describe('SAA-84 · BLQ-01 · 1ª fórmula com insumos do estoque em fazenda nova (RLS real)', () => {
  it('consultor lê insumos do estoque, cria a 1ª fórmula (1.000 kg/t, 1 lote) e relê a v1 com lote_cocho ativo', async () => {
    const leitores = criarLeitoresDaPaginaDaNutricao(consultor, relogioDoAparelho);
    const lerFormulas = leituraDeFormulas(leitores);
    const antes = await lerFormulas(ids.faz);
    if (!antes.ok) throw new Error(`Leitura inicial falhou: ${JSON.stringify(antes.erro)}`);
    expect(antes.valor.conteudo.suplementos).toEqual([]);
    expect(antes.valor.conteudo.insumosDaFazenda).toEqual(
      expect.arrayContaining([
        { id: ids.nuc, nome: 'Núcleo QA', origem: 'estoque' },
        { id: ids.sal, nome: 'Sal QA', origem: 'estoque' },
      ]),
    );
    const criada = await salvarFormula(consultor, {
      acao: 'criar',
      fazendaId: ids.faz,
      suplemento: { nome: 'Núcleo QA 1ª Fórmula', tipo: 'proteinado', consumoReferenciaGramas: 150 },
      ingredientes: [
        { insumoFazendaId: ids.nuc, inclusao: 0.4 },
        { insumoFazendaId: ids.sal, inclusao: 0.6 },
      ],
      lotes: [ids.lot],
    });
    if (!criada.ok) throw new Error(`Criação da 1ª fórmula falhou: ${JSON.stringify(criada.erro)}`);
    const suplementoId = esquemaDaFormulaGravada.parse(criada.valor).suplementoId;
    if (suplementoId === null) throw new Error('Fórmula criada sem suplementoId');
    const depois = await lerFormulas(ids.faz);
    if (!depois.ok) throw new Error(`Releitura falhou: ${JSON.stringify(depois.erro)}`);
    const suplemento = depois.valor.conteudo.suplementos.find((item) => item.id === suplementoId);
    expect(suplemento).toMatchObject({
      nome: 'Núcleo QA 1ª Fórmula',
      referenciaGramas: 150,
      versao: 1,
      lotes: ['L-0001 Lote QA'],
      usadoEmPanPublicado: 'nao',
    });
    expect(suplemento?.ingredientes).toEqual([
      { insumoFazendaId: ids.nuc, nome: 'Núcleo QA', origem: 'estoque', kgPorT: 400 },
      { insumoFazendaId: ids.sal, nome: 'Sal QA', origem: 'estoque', kgPorT: 600 },
    ]);
    expect(depois.valor.conteudo.lotesDaFazenda).toContainEqual({ id: ids.lot, nome: 'L-0001 Lote QA' });
  });

  it('soma diferente de 1.000 kg/t é recusada sem gravar suplemento, fórmula ou lote_cocho', async () => {
    const leitores = criarLeitoresDaPaginaDaNutricao(consultor, relogioDoAparelho);
    const lerFormulas = leituraDeFormulas(leitores);
    const resultado = await salvarFormula(consultor, {
      acao: 'criar',
      fazendaId: ids.faz,
      suplemento: { nome: 'Núcleo Inválido', tipo: 'proteinado', consumoReferenciaGramas: 150 },
      ingredientes: [
        { insumoFazendaId: ids.nuc, inclusao: 0.4 },
        { insumoFazendaId: ids.sal, inclusao: 0.5 },
      ],
      lotes: [ids.lot],
    });
    expect(resultado).toEqual({ ok: false, erro: { codigo: 'inclusao_da_formula_nao_soma_um' } });
    const depois = await lerFormulas(ids.faz);
    if (!depois.ok) throw new Error(`Releitura falhou: ${JSON.stringify(depois.erro)}`);
    expect(depois.valor.conteudo.suplementos.map((item) => item.nome)).toEqual(['Núcleo QA 1ª Fórmula']);
    const banco = servico();
    const formulas = await banco.from('formula').select('id').eq('fazenda_id', ids.faz);
    if (formulas.error !== null) throw new Error(formulas.error.message);
    expect(formulas.data).toHaveLength(1);
    const ligacoes = await banco.from('lote_cocho').select('id').eq('fazenda_id', ids.faz);
    if (ligacoes.error !== null) throw new Error(ligacoes.error.message);
    expect(ligacoes.data).toHaveLength(1);
  });
});
