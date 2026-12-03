import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarConsultarLotacao } from '@central/aplicacao';
import { criarLeitorDoCadastroDaPastagemEmMemoria } from '@central/aplicacao/testes';
import { criarFuso } from '@central/dominio';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarLeitoresDoNucleoSupabase, type LeitoresDoNucleo } from './leitoresDoNucleoSupabase';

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

async function entrarComo(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-${String(relogioDoAparelho.agora())}`,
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

const fatores: Array<{ readonly cliente: ClienteSupabase; readonly id: string }> = [];

afterAll(async () => {
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

async function anoDaLotacaoDoSeed(cliente: ClienteSupabase): Promise<number> {
  const { data } = await cliente.from('documento').select('ano').eq('tipo', 'carga_suporte').single();
  return data?.ano ?? 0;
}

function lerTudo(leitores: LeitoresDoNucleo, fazendaId: string, ano: number) {
  return Promise.all([
    leitores.pastagem.lerPastos(fazendaId),
    leitores.pastagem.lerParametrosDosPastos(fazendaId),
    leitores.pastagem.lerVedacoes(fazendaId),
    leitores.rebanho.lerLotesAtivos(fazendaId),
    leitores.nutricao.lerSuplementos(fazendaId),
    leitores.nutricao.lerEmbalagensAtivas(fazendaId),
    leitores.nutricao.lerFormulasVigentes(fazendaId),
    leitores.nutricao.lerCustosDosInsumos(fazendaId),
  ]).then(async (listas) => ({
    listas,
    ajuste: await leitores.padroes.lerAjusteDaFazenda(fazendaId),
    lotacao: await leitores.documentos.lerRecomendacoesDaLotacao({ fazendaId, ano }),
  }));
}

let consultorA: LeitoresDoNucleo;
let consultoraB: LeitoresDoNucleo;
let ano: number;

beforeAll(async () => {
  const clienteDoConsultorA = await entrarComo(CONSULTOR_A);
  consultorA = criarLeitoresDoNucleoSupabase(clienteDoConsultorA);
  consultoraB = criarLeitoresDoNucleoSupabase(await entrarComo(CONSULTORA_B));
  ano = await anoDaLotacaoDoSeed(clienteDoConsultorA);
});

describe('D-715 · ENG-112 · leitura do núcleo com o RLS do usuário no Supabase local semeado', () => {
  it('o consultor A lê pastos, parâmetros, vedações, lotes e nutrição da fazenda dele', async () => {
    const { listas, lotacao } = await lerTudo(consultorA, FAZENDA_DO_CONSULTOR_A, ano);

    for (const lista of listas) {
      expect(lista.ok).toBe(true);
      expect(lista.ok && lista.valor.length).toBeGreaterThan(0);
    }
    expect(lotacao.ok && lotacao.valor?.rascunho?.conteudo.geral).toContain('Fazenda dentro do suporte');
  });

  it('o consultor A lê os padrões vigentes da Máxima convertidos no domínio', async () => {
    const padroes = await consultorA.padroes.lerPadroesVigentes();

    expect(padroes.ok && padroes.valor.forrageiras.parametros.get('braquiarao')?.diasDeSafra).toBe(150);
    expect(padroes.ok && padroes.valor.parametrosDeManejo.tamanhoMaximoDeLote.garrotes).toBe(120);
    expect(padroes.ok && padroes.valor.categorias.uaDeReferencia.boi_terminacao).toBe(1.15);
  });

  it('o consultor A recebe lista vazia, sem ajuste e sem documento na fazenda do consultor B', async () => {
    const { listas, ajuste, lotacao } = await lerTudo(consultorA, FAZENDA_DO_CONSULTOR_B, ano);

    expect(listas).toEqual(listas.map(() => ({ ok: true, valor: [] })));
    expect(ajuste).toEqual({ ok: true, valor: undefined });
    expect(lotacao).toEqual({ ok: true, valor: undefined });
  });

  it('a consultora B também não vê nada da fazenda do consultor A', async () => {
    const { listas, lotacao } = await lerTudo(consultoraB, FAZENDA_DO_CONSULTOR_A, ano);

    expect(listas).toEqual(listas.map(() => ({ ok: true, valor: [] })));
    expect(lotacao).toEqual({ ok: true, valor: undefined });
  });

  it('ADR 0010 · a consulta da lotação roda com os leitores reais na fazenda do consultor A', async () => {
    const fuso = criarFuso('America/Cuiaba');
    if (!fuso.ok) throw new Error('fuso da fazenda do seed inválido');
    const consultarLotacao = criarConsultarLotacao({
      ...consultorA,
      cadastro: criarLeitorDoCadastroDaPastagemEmMemoria({
        fazenda: { id: FAZENDA_DO_CONSULTOR_A, fuso: fuso.valor },
        retiros: [],
        forrageiras: [],
      }),
      relogio: relogioDoAparelho,
    });

    const lotacao = await consultarLotacao({
      usuario: {
        id: CONSULTOR_A,
        vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_DO_CONSULTOR_A }],
        equipeMaxima: ['consultor'],
      },
      fazenda: { id: FAZENDA_DO_CONSULTOR_A, fuso: fuso.valor },
      epoca: 'seca',
    });

    expect(lotacao.ok && lotacao.valor.pastos.length).toBe(24);
    expect(lotacao.ok && lotacao.valor.pastosSemParametros).toBe(0);
  });
});
