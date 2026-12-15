import type { Database } from '@central/contratos';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SENHA_LOCAL_DO_SEED } from '../../../../../scripts/semear-banco.mjs';
import { codigoDoAutenticador } from '../../../tests/acesso/codigoDoAutenticador';
import { entregasAtrasadasDoDia } from '../../funcionalidades/rotina/entregasAtrasadas.ts';
import { relogioDoAparelho } from '../relogio';
import { criarClienteSupabase, type ClienteSupabase } from './clienteSupabase';
import { criarLeitorDaGestaoSupabase } from './leitorDaGestaoSupabase';

const FAZENDA_DO_CONSULTOR = '5eed0003-0000-4000-8000-000000000001';
const CONSULTOR = 'consultor@maxima.test';
const RELATORIO = 'd25a0000-0000-4000-8000-000000000001';
const FECHAMENTO = 'd25a0000-0000-4000-8000-000000000002';
const VISITA_DO_TESTE = 'd25a0000-0000-4000-8000-000000000003';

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
    friendlyName: `integracao-entregas-${String(relogioDoAparelho.agora())}`,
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

beforeAll(async () => {
  const alertas = await servico()
    .from('alerta_da_fazenda')
    .insert([
      {
        id: RELATORIO,
        fazenda_id: FAZENDA_DO_CONSULTOR,
        versao: 1,
        tipo: 'relatorio_atrasado',
        origem_id: VISITA_DO_TESTE,
        gravidade: 'atencao',
        titulo: 'Relatório da visita atrasado',
        detalhe: 'Visita concluída em 01/12/2026; o relatório vencia em 08/12/2026, 7 dias depois da visita',
        aberto_em: '2026-12-09T12:00:00Z',
        situacao: 'aberto',
      },
      {
        id: FECHAMENTO,
        fazenda_id: FAZENDA_DO_CONSULTOR,
        versao: 1,
        tipo: 'fechamento_atrasado',
        origem_id: null,
        gravidade: 'atencao',
        titulo: 'Fechamento do mês atrasado',
        detalhe: 'Sem fechamento publicado: novembro de 2026',
        aberto_em: '2026-12-11T12:00:00Z',
        situacao: 'fechado',
      },
    ]);
  if (alertas.error !== null) throw new Error(`Alertas do teste: ${alertas.error.message}`);
});

afterAll(async () => {
  const fechados = await servico()
    .from('alerta_da_fazenda')
    .update({ situacao: 'fechado', versao: 2 })
    .eq('id', RELATORIO);
  if (fechados.error !== null) throw new Error(`Alerta do teste não fechado: ${fechados.error.message}`);
  await Promise.all(fatores.map(({ cliente, id }) => cliente.auth.mfa.unenroll({ factorId: id })));
});

describe('ENG-115 · D2.5 · D-1040 · o Meu dia mostra a entrega atrasada lida do banco', () => {
  it('o consultor lê pelo leitor real o relatório atrasado em aberto, e o fechamento já fechado fica de fora', async () => {
    const cliente = await entrarComo(CONSULTOR);
    const lidos = await criarLeitorDaGestaoSupabase(cliente, relogioDoAparelho).lerAlertas();
    if (!lidos.ok) throw new Error(`Leitura falhou: ${JSON.stringify(lidos.erro)}`);
    const atrasadas = entregasAtrasadasDoDia(lidos.valor);
    expect(atrasadas.map(({ id, tipo, titulo }) => ({ id, tipo, titulo }))).toContainEqual({
      id: RELATORIO,
      tipo: 'relatorio_atrasado',
      titulo: 'Relatório da visita atrasado',
    });
    expect(lidos.valor.some(({ id }) => id === FECHAMENTO)).toBe(true);
    expect(atrasadas.some(({ id }) => id === FECHAMENTO)).toBe(false);
  });
});
