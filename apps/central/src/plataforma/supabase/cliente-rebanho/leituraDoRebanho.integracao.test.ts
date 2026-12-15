import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../../relogio';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase';
import { criarLeitoresDaPaginaDoRebanho } from './index.ts';
import { criarLeitoresDaPaginaDaNutricao } from '../nutricaoDaPagina/index.ts';
import { criarComandosDaPaginaDoCliente } from './comandos.ts';

const FAZENDA_DO_CONSULTOR_A = '5eed0003-0000-4000-8000-000000000001';
const FAZENDA_DO_CONSULTOR_B = '5eed0003-0000-4000-8000-000000000002';
const CONSULTOR_A = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

const fatores: Array<{ readonly cliente: ClienteSupabase; readonly id: string }> = [];

async function entrarComo(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-rebanho-${String(relogioDoAparelho.agora())}`,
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

function usar<T>(leitor: ((fazendaId: string) => T) | undefined): (fazendaId: string) => T {
  if (leitor === undefined) throw new Error('Leitor da página não ligado');
  return leitor;
}

function valorOk<T>(resultado: { ok: true; valor: T } | { ok: false; erro: unknown }): T {
  if (!resultado.ok) throw new Error(`Leitura falhou: ${JSON.stringify(resultado.erro)}`);
  return resultado.valor;
}

afterAll(async () => {
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

let cliente: ClienteSupabase;
let clienteB: ClienteSupabase;

beforeAll(async () => {
  cliente = await entrarComo(CONSULTOR_A);
  clienteB = await entrarComo(CONSULTORA_B);
});

describe('D-715 · ENG-104 · leitura de rebanho e nutrição do cliente com o RLS do consultor', () => {
  it('o consultor lê lotes, detalhes, históricos, compras, encerrados e cadastro da fazenda dele', async () => {
    const leitores = criarLeitoresDaPaginaDoRebanho(cliente, relogioDoAparelho);
    const lotes = valorOk(await usar(leitores.lotes)(FAZENDA_DO_CONSULTOR_A));
    const detalhes = valorOk(await usar(leitores.detalhesDeLote)(FAZENDA_DO_CONSULTOR_A));
    const historicos = valorOk(await usar(leitores.historicos)(FAZENDA_DO_CONSULTOR_A));
    const compras = valorOk(await usar(leitores.comprasEVendas)(FAZENDA_DO_CONSULTOR_A));
    const encerrados = valorOk(await usar(leitores.encerrados)(FAZENDA_DO_CONSULTOR_A));
    const cadastro = valorOk(await usar(leitores.cadastroEmMassa)(FAZENDA_DO_CONSULTOR_A));
    const projecao = valorOk(await usar(leitores.projecao)(FAZENDA_DO_CONSULTOR_A));

    expect(lotes.conteudo.lotes.length).toBeGreaterThan(0);
    expect(detalhes.conteudo.detalhes.length).toBeGreaterThan(0);
    expect(historicos.origem).toBe('real');
    expect(compras.origem).toBe('real');
    expect(compras.conteudo.podeVerReais).toBe('sim');
    expect(encerrados.origem).toBe('real');
    expect(cadastro.conteudo.pastos.length).toBeGreaterThan(0);
    expect(Array.isArray(projecao.conteudo.categorias)).toBe(true);
  });

  it('o consultor lê o fechamento e as fórmulas da fazenda dele', async () => {
    const leitores = criarLeitoresDaPaginaDaNutricao(cliente, relogioDoAparelho);
    const fechamento = valorOk(await usar(leitores.fechamento)(FAZENDA_DO_CONSULTOR_A));
    const formulas = valorOk(await usar(leitores.formulas)(FAZENDA_DO_CONSULTOR_A));
    const dieta = valorOk(await usar(leitores.dietaPlanejada)(FAZENDA_DO_CONSULTOR_A));
    const confinamento = valorOk(await usar(leitores.confinamento)(FAZENDA_DO_CONSULTOR_A));

    expect(fechamento.conteudo.categorias.length).toBeGreaterThan(0);
    expect(formulas.conteudo.suplementos.length).toBeGreaterThan(0);
    expect(Array.isArray(dieta.conteudo.sistemas)).toBe(true);
    expect(Array.isArray(confinamento.conteudo.giros)).toBe(true);
  });

  it('o consultor grava projeção, dieta e giro pelo adaptador real e relê o que gravou', async () => {
    const comandos = criarComandosDaPaginaDoCliente(cliente);
    const leitores = criarLeitoresDaPaginaDoRebanho(cliente, relogioDoAparelho);
    const revisao = valorOk(await usar(leitores.projecao)(FAZENDA_DO_CONSULTOR_A)).conteudo.revisao;
    const conteudoDaProjecao = {
      meses: ['jan'],
      epocas: ['aguas'],
      indices: [],
      categorias: [{ nome: 'QA-CONSULTOR-20261204', meses: [1], movimento: '—' }],
      alteradas: [],
      movimentos: [],
      serie: [{ mes: 'jan', atual: 1, original: 1, origem: 'reprojetado' }],
      mesAtual: 0,
      anoOriginal: 'QA-CONSULTOR-20261204',
    };
    const salvou = await comandos.salvarProjecaoRebanho({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      ano: 2027,
      revisao,
      conteudo: conteudoDaProjecao,
    });
    const publicou = await comandos.publicarProjecaoRebanho({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      ano: 2027,
      revisao,
      conteudo: conteudoDaProjecao,
    });
    const dieta = await comandos.salvarDietaPlanejada({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      conteudo: {
        sistemas: [
          {
            id: 'qa',
            nome: 'QA-CONSULTOR-20261204',
            descricao: '',
            ingredientes: ['Milho'],
            fases: [{ nome: 'Terminação', dias: 100, kgPorCabecaDia: 10, composicaoPct: { Milho: 100 } }],
            entradas: 0,
            origemDasEntradas: '',
            periodo: '',
            comprarAte: {},
          },
        ],
      },
    });
    const lote = await cliente
      .from('lote')
      .select('id')
      .eq('fazenda_id', FAZENDA_DO_CONSULTOR_A)
      .limit(1)
      .maybeSingle();
    const giro = await comandos.salvarGiroDeConfinamento({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      giro: {
        loteId: lote.data?.id,
        currais: 'QA-CONSULTOR-20261204',
        entrada: '2026-11-01',
        cabecas: 10,
        pesoEntradaKg: 300,
        situacao: 'em-andamento',
      },
    });

    expect(salvou.ok).toBe(true);
    expect(publicou.ok ? 'ok' : JSON.stringify(publicou.erro)).toBe('ok');
    expect(dieta.ok).toBe(true);
    expect(giro.ok).toBe(true);
    const nutricao = criarLeitoresDaPaginaDaNutricao(cliente, relogioDoAparelho);
    expect(valorOk(await usar(leitores.projecao)(FAZENDA_DO_CONSULTOR_A)).conteudo.categorias[0]?.nome).toBe(
      'QA-CONSULTOR-20261204',
    );
    expect(valorOk(await usar(nutricao.dietaPlanejada)(FAZENDA_DO_CONSULTOR_A)).conteudo.sistemas[0]?.nome).toBe(
      'QA-CONSULTOR-20261204',
    );
    expect(
      valorOk(await usar(nutricao.confinamento)(FAZENDA_DO_CONSULTOR_A)).conteudo.giros.some(
        (item) => item.currais === 'QA-CONSULTOR-20261204',
      ),
    ).toBe(true);
  });

  it('a consultora B não grava projeção, dieta nem giro na fazenda do consultor A', async () => {
    const comandos = criarComandosDaPaginaDoCliente(clienteB);
    const projecao = await comandos.salvarProjecaoRebanho({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      ano: 2027,
      revisao: 0,
      conteudo: {
        meses: [],
        epocas: [],
        indices: [],
        categorias: [],
        alteradas: [],
        movimentos: [],
        serie: [],
        mesAtual: 0,
        anoOriginal: '',
      },
    });
    const dieta = await comandos.salvarDietaPlanejada({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      conteudo: { sistemas: [] },
    });
    const giro = await comandos.salvarGiroDeConfinamento({
      fazendaId: FAZENDA_DO_CONSULTOR_A,
      giro: {
        currais: 'QA-CONSULTOR-20261204',
        entrada: '2026-11-01',
        cabecas: 10,
        pesoEntradaKg: 300,
        situacao: 'em-andamento',
      },
    });
    expect(projecao.ok).toBe(false);
    expect(dieta.ok).toBe(false);
    expect(giro.ok).toBe(false);
  });

  it('o consultor A não vê rebanho nem nutrição da fazenda do consultor B', async () => {
    const rebanho = criarLeitoresDaPaginaDoRebanho(cliente, relogioDoAparelho);
    const nutricao = criarLeitoresDaPaginaDaNutricao(cliente, relogioDoAparelho);
    const lotes = valorOk(await usar(rebanho.lotes)(FAZENDA_DO_CONSULTOR_B));
    const detalhes = valorOk(await usar(rebanho.detalhesDeLote)(FAZENDA_DO_CONSULTOR_B));
    const historicos = valorOk(await usar(rebanho.historicos)(FAZENDA_DO_CONSULTOR_B));
    const compras = valorOk(await usar(rebanho.comprasEVendas)(FAZENDA_DO_CONSULTOR_B));
    const encerrados = valorOk(await usar(rebanho.encerrados)(FAZENDA_DO_CONSULTOR_B));
    const cadastro = valorOk(await usar(rebanho.cadastroEmMassa)(FAZENDA_DO_CONSULTOR_B));
    const formulas = valorOk(await usar(nutricao.formulas)(FAZENDA_DO_CONSULTOR_B));
    const fechamento = valorOk(await usar(nutricao.fechamento)(FAZENDA_DO_CONSULTOR_B));
    const projecao = valorOk(await usar(rebanho.projecao)(FAZENDA_DO_CONSULTOR_B));
    const dieta = valorOk(await usar(nutricao.dietaPlanejada)(FAZENDA_DO_CONSULTOR_B));
    const confinamento = valorOk(await usar(nutricao.confinamento)(FAZENDA_DO_CONSULTOR_B));

    expect(lotes.conteudo.lotes).toEqual([]);
    expect(detalhes.conteudo.detalhes).toEqual([]);
    expect(historicos.conteudo.eventos).toEqual([]);
    expect(compras.conteudo.operacoes).toEqual([]);
    expect(compras.conteudo.podeVerReais).toBe('nao');
    expect(encerrados.conteudo.encerrados).toEqual([]);
    expect(cadastro.conteudo.pastos).toEqual([]);
    expect(formulas.conteudo.suplementos).toEqual([]);
    expect(fechamento.conteudo.categorias).toEqual([]);
    expect(projecao.conteudo.categorias).toEqual([]);
    expect(Array.isArray(dieta.conteudo.sistemas)).toBe(true);
    expect(Array.isArray(confinamento.conteudo.giros)).toBe(true);
  });
});
