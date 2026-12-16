import { afterAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarLeitorDaGestaoRegionalSupabase } from './leitorDaGestaoRegionalSupabase';
import { diaDeHoje } from './leitorDaRegiaoSupabase';

const CONSULTOR_DO_CENTRO_OESTE = '5eed0001-0000-4000-8000-000000000007';
const VISITA_DO_SEED = '5eed0039-0000-4000-8000-000000000001';
const MS_POR_DIA = 86_400_000;

const fatores: Array<{ readonly cliente: ClienteSupabase; readonly id: string }> = [];

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(`O teste de integração precisa de ${nome} do Supabase local (pnpm -s banco:status -o env).`);
  }
  return valor;
}

async function entrar(email: string): Promise<ClienteSupabase> {
  const cliente = criarClienteSupabase({ url: exigir('API_URL'), chavePublica: exigir('ANON_KEY') });
  const { error } = await cliente.auth.signInWithPassword({ email, password: SENHA_LOCAL_DO_SEED });
  if (error !== null) throw new Error(`Não entrou como ${email}: ${error.message}`);
  return cliente;
}

async function inscreverSegundoFator(email: string): Promise<ClienteSupabase> {
  const cliente = await entrar(email);
  const inscricao = await cliente.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `integracao-entregas-da-regiao-${String(relogioDoAparelho.agora())}`,
  });
  if (inscricao.error !== null) throw new Error(`Não ligou o autenticador de ${email}: ${inscricao.error.message}`);
  const confirmacao = await cliente.auth.mfa.challengeAndVerify({
    factorId: inscricao.data.id,
    code: codigoDoAutenticador(inscricao.data.totp.secret, Number(relogioDoAparelho.agora())),
  });
  if (confirmacao.error !== null) throw new Error(`Não confirmou o 2º fator de ${email}: ${confirmacao.error.message}`);
  fatores.push({ cliente, id: inscricao.data.id });
  return cliente;
}

const comSegundoFatorJa = new Map<string, Promise<ClienteSupabase>>();

function comSegundoFator(email: string): Promise<ClienteSupabase> {
  const existente = comSegundoFatorJa.get(email);
  if (existente !== undefined) return existente;
  const nova = inscreverSegundoFator(email);
  comSegundoFatorJa.set(email, nova);
  return nova;
}

function desde(): string {
  return new Date(Date.parse(diaDeHoje(relogioDoAparelho)) - 30 * MS_POR_DIA).toISOString().slice(0, 10);
}

function idsDasVisitas(resposta: unknown): ReadonlyArray<string> {
  if (typeof resposta !== 'object' || resposta === null || !('visitas' in resposta) || !Array.isArray(resposta.visitas))
    return [];
  return resposta.visitas.flatMap((visita: unknown) =>
    typeof visita === 'object' && visita !== null && 'visita_id' in visita && typeof visita.visita_id === 'string'
      ? [visita.visita_id]
      : [],
  );
}

afterAll(async () => {
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

describe('T-300 · D-1040 · entregas da região lidas do banco local', () => {
  it('sem o segundo fator, a função recusa a leitura', async () => {
    const gestor = await entrar('gestor@maxima.test');
    const { error } = await gestor.rpc('entregas_da_regiao', { p_desde: desde() });
    expect(error?.code).toBe('42501');
  });

  it('o gestor da região lê a visita concluída do seed, e a consultora de outra região não', async () => {
    const [gestor, outra] = await Promise.all([
      comSegundoFator('gestor@maxima.test'),
      comSegundoFator('consultora-b@maxima.test'),
    ]);
    const [doGestor, daOutra] = await Promise.all([
      gestor.rpc('entregas_da_regiao', { p_desde: desde() }),
      outra.rpc('entregas_da_regiao', { p_desde: desde() }),
    ]);
    expect(doGestor.error).toBeNull();
    expect(daOutra.error).toBeNull();
    expect(idsDasVisitas(doGestor.data)).toContain(VISITA_DO_SEED);
    expect(idsDasVisitas(daOutra.data)).not.toContain(VISITA_DO_SEED);
  });

  it('pelo leitor real, o relatório da visita aparece a vencer para quem visitou', async () => {
    const gestor = await comSegundoFator('gestor@maxima.test');
    const equipe = await criarLeitorDaGestaoRegionalSupabase(gestor, relogioDoAparelho).lerEquipe();
    if (!equipe.ok) throw new Error(`Leitura falhou: ${JSON.stringify(equipe.erro)}`);
    const consultor = equipe.valor.consultores.find(({ id }) => id === CONSULTOR_DO_CENTRO_OESTE);
    expect(consultor?.entregasPrevistas).not.toBeNull();
    expect(consultor?.entregasAVencer ?? 0).toBeGreaterThanOrEqual(1);
    expect(equipe.valor.entregasAlvo).toBeNull();
  });
});
