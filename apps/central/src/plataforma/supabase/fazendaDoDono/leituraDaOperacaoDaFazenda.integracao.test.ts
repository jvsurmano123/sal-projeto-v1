import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../../relogio';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase';
import type { Resultado } from '@central/dominio';
import { criarLeitorDaFazendaDoDonoSupabase, type LeitoresDaFazendaDoDono } from './leitorDaFazendaDoDonoSupabase.ts';

const SERRA_DOURADA = '5eed0003-0000-4000-8000-000000000001';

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
    friendlyName: `integracao-operacao-${String(relogioDoAparelho.agora())}`,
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

function valorOk<T>(resultado: Resultado<T, unknown>): T {
  if (!resultado.ok) throw new Error(`Leitura falhou: ${JSON.stringify(resultado.erro)}`);
  return resultado.valor;
}

function leitoresDe(cliente: ClienteSupabase): LeitoresDaFazendaDoDono {
  return criarLeitorDaFazendaDoDonoSupabase(cliente, relogioDoAparelho, exigir('API_URL'));
}

function leitor<K extends keyof LeitoresDaFazendaDoDono>(
  leitores: LeitoresDaFazendaDoDono,
  chave: K,
): LeitoresDaFazendaDoDono[K] {
  return leitores[chave];
}

afterAll(async () => {
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

let clienteDoDono: ClienteSupabase;
let clienteDoCapataz: ClienteSupabase;
let dono: LeitoresDaFazendaDoDono;
let capataz: LeitoresDaFazendaDoDono;
let vaqueiro: LeitoresDaFazendaDoDono;

beforeAll(async () => {
  clienteDoDono = await entrarComo('admin@serradourada.test');
  clienteDoCapataz = await entrarComo('capataz@serradourada.test');
  dono = leitoresDe(clienteDoDono);
  capataz = leitoresDe(clienteDoCapataz);
  vaqueiro = leitoresDe(await entrarComo('vaqueiro@serradourada.test'));
});

describe('E10 · a casca do dono lê a fazenda semeada, sem exemplo', () => {
  it('T-210 · o rebanho vem dos lotes ativos do seed', async () => {
    const lido = valorOk(await leitor(dono, 'lerRebanho')(SERRA_DOURADA));
    expect(lido.origem).toBe('banco');
    expect(lido.conteudo.lotes.length).toBeGreaterThan(0);
    expect(lido.conteudo.lotes.map((lote) => lote.nome)).toContain('Vacas paridas do Brejão');
    expect(lido.conteudo.unidadesAnimais).toBeGreaterThan(0);
  });

  it('T-230 · a pastagem traz área e situação do pasto, e o mapa é o base do OpenStreetMap', async () => {
    const lido = valorOk(await leitor(dono, 'lerPastagem')(SERRA_DOURADA));
    const brejao = lido.conteudo.pastos.find((pasto) => pasto.nome === 'Pasto do Brejão');
    expect(brejao).toMatchObject({ retiro: 'Retiro do Brejão', areaHa: 349.6 });
    expect(lido.conteudo.eficienciaPercentual).toBeGreaterThan(0);
    expect(lido.conteudo.mapaBase.urlDosTiles).toContain('openstreetmap');
  });

  it('T-220 · a nutrição usa o alvo do PAN e não inventa consumo sem lançamento no campo', async () => {
    const lido = valorOk(await leitor(dono, 'lerNutricao')(SERRA_DOURADA));
    const vacas = lido.conteudo.lotes.find((lote) => lote.lote === 'Vacas paridas do Brejão');
    expect(vacas?.alvoGramas).toBeGreaterThan(0);
    expect(vacas?.consumoGramas).toBeNull();
    expect(lido.conteudo.demandaDaSemanaKg).toBeGreaterThan(0);
  });

  it('D-054 · o dono pode ver valores em reais; capataz e vaqueiro não recebem custo por cabeça', async () => {
    const doDonoVeReais = await clienteDoDono.rpc('ve_valores_em_reais', { p_fazenda_id: SERRA_DOURADA });
    expect(doDonoVeReais.data).toBe(true);
    const doCapatazVeReais = await clienteDoCapataz.rpc('ve_valores_em_reais', { p_fazenda_id: SERRA_DOURADA });
    expect(doCapatazVeReais.data).toBe(false);
    valorOk(await leitor(dono, 'lerNutricao')(SERRA_DOURADA));
    const doCapataz = valorOk(await leitor(capataz, 'lerNutricao')(SERRA_DOURADA));
    expect(doCapataz.conteudo.lotes.every((lote) => lote.custoPorCabeca === null)).toBe(true);
    const doVaqueiro = valorOk(await leitor(vaqueiro, 'lerNutricao')(SERRA_DOURADA));
    expect(doVaqueiro.conteudo.lotes.every((lote) => lote.custoPorCabeca === null)).toBe(true);
  });

  it('T-240 · o plano tático publicado é lido do documento, sem sistemas inventados', async () => {
    const lido = valorOk(await leitor(dono, 'lerPlanoTatico')(SERRA_DOURADA));
    expect(lido.origem).toBe('banco');
    expect(Array.isArray(lido.conteudo.sistemas)).toBe(true);
    expect(typeof lido.conteudo.vigencia).toBe('string');
  });

  it('T-111 · D-863 · a busca no servidor só encontra itens da Serra Dourada', async () => {
    const buscar = (termo: string, deslocamento = 0) =>
      leitor(
        dono,
        'lerBusca',
      )({
        fazendaId: SERRA_DOURADA,
        termo,
        tipos: ['lote', 'pasto', 'entrega', 'documento'],
        deslocamento,
      });
    const lido = valorOk(await buscar('brejao'));
    const titulos = lido.conteudo.resultados.map((resultado) => resultado.titulo);
    expect(titulos).toContain('Lote Vacas paridas do Brejão');
    expect(titulos).toContain('Pasto do Brejão');
    expect(lido.conteudo.total).toBe(lido.conteudo.resultados.length);
    const babacu = valorOk(await buscar('babaçu'));
    expect(babacu.conteudo.resultados.map((resultado) => resultado.titulo)).not.toContain('Pasto do Babaçu');
    expect(lido.conteudo.resultados.every((resultado) => resultado.id.includes(':'))).toBe(true);
  });
});
