import { beforeAll, describe, expect, it } from 'vitest';
import { esquemaDoPacoteDoCampo } from '@central/contratos';
import { SENHA_LOCAL_DO_SEED } from '../../../../../../scripts/semear-banco.mjs';
import { relogioDoAparelho } from '../../relogio.ts';
import { criarClienteSupabase, type ClienteSupabase } from '../clienteSupabase.ts';
import { criarLeitorDasEntregas } from './leitorDasEntregas.ts';
import { criarLeitorDaEstrutura } from './leitorDaEstrutura.ts';
import { criarLeitorDasDistribuicoes } from './leitorDasDistribuicoes.ts';
import { criarLeitorDasRevisoes } from './leitorDasRevisoes.ts';
import { criarLeitorDasVisitas } from './leitorDasVisitas.ts';
import { criarLeitorDosAlertas } from './leitorDosAlertas.ts';
import { criarLeitorDoContrato } from './leitorDoContrato.ts';
import { criarLeitorDaGestaoSupabase } from '../leitorDaGestaoSupabase.ts';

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
  return cliente;
}

let cliente: ClienteSupabase;
let fazendaId: string;

beforeAll(async () => {
  cliente = await entrarComo('admin@serradourada.test');
  const fazenda = await cliente.from('fazenda').select('id').limit(1).maybeSingle();
  if (fazenda.error !== null || fazenda.data === null) throw new Error('O seed não tem fazenda visível para o admin.');
  fazendaId = fazenda.data.id;
});

describe('T-260 a T-283 · leitura real da página do cliente no Supabase local', () => {
  it('T-260 · visitas e T-262 · alertas respondem com origem real', async () => {
    const [visitas, alertas] = await Promise.all([
      criarLeitorDasVisitas(cliente)(fazendaId),
      criarLeitorDosAlertas(cliente)(fazendaId),
    ]);
    expect(visitas.ok && visitas.valor.origem).toBe('real');
    expect(alertas.ok && alertas.valor.origem).toBe('real');
  });

  it('T-263 · revisões respondem com a fila e o contador de 30 dias', async () => {
    const revisoes = await criarLeitorDasRevisoes({ cliente, relogio: relogioDoAparelho })(fazendaId);
    expect(revisoes.ok).toBe(true);
    if (!revisoes.ok) return;
    expect(revisoes.valor.origem).toBe('real');
    expect(Array.isArray(revisoes.valor.conteudo.itens)).toBe(true);
    expect(revisoes.valor.conteudo.resolvidasEm30Dias).toBeGreaterThanOrEqual(0);
  });

  it('T-265 · o histórico lê as distribuições e os pastos sem distribuição do seed', async () => {
    const distribuicoes = await criarLeitorDasDistribuicoes({ cliente, relogio: relogioDoAparelho })(fazendaId);
    expect(distribuicoes.ok).toBe(true);
    if (!distribuicoes.ok) return;
    expect(distribuicoes.valor.origem).toBe('real');
    expect(distribuicoes.valor.conteudo.pastosNoTotal).toBeGreaterThan(0);
    expect(Array.isArray(distribuicoes.valor.conteudo.lancamentos)).toBe(true);
  });

  it('T-280 · a estrutura lê retiros e pastos do seed', async () => {
    const estrutura = await criarLeitorDaEstrutura(cliente)(fazendaId);
    expect(estrutura.ok).toBe(true);
    if (!estrutura.ok) return;
    expect(estrutura.valor.origem).toBe('real');
    expect(estrutura.valor.conteudo.retiros.length).toBeGreaterThan(0);
    expect(estrutura.valor.conteudo.pastos.length).toBeGreaterThan(0);
  });

  it('C4.1 · o pacote real do campo traz o sincronizadoEm dos eventos do seed', async () => {
    const { data, error } = await cliente.rpc('pacote_do_campo', { p_fazenda_id: fazendaId });
    expect(error).toBeNull();
    const pacote = esquemaDoPacoteDoCampo.safeParse(data);
    expect(pacote.success).toBe(true);
    if (!pacote.success) return;
    expect(pacote.data.eventos.length).toBeGreaterThan(0);
    expect(pacote.data.eventos.every((evento) => evento.sincronizadoEm !== undefined)).toBe(true);
  });

  it('T-280 · D-204 · o leitor real traz a área calculada e qual vale em cada pasto', async () => {
    const estrutura = await criarLeitorDaEstrutura(cliente)(fazendaId);
    expect(estrutura.ok).toBe(true);
    if (!estrutura.ok) return;
    const pasto = estrutura.valor.conteudo.pastos[0];
    expect(typeof pasto?.valeACalculada).toBe('boolean');
    expect(pasto?.areaCalculada === null || typeof pasto?.areaCalculada === 'number').toBe(true);
  });

  it('T-270 · entregas respondem com origem real mesmo sem entrega no seed', async () => {
    const entregas = await criarLeitorDasEntregas({ cliente, relogio: relogioDoAparelho })(fazendaId);
    expect(entregas.ok).toBe(true);
    if (!entregas.ok) return;
    expect(entregas.valor.origem).toBe('real');
    expect(Array.isArray(entregas.valor.conteudo.entregas)).toBe(true);
  });

  it('T-282 · o contrato responde com origem real e sem inventar vigência quando não há contrato', async () => {
    const contrato = await criarLeitorDoContrato({ cliente, relogio: relogioDoAparelho })(fazendaId);
    expect(contrato.ok).toBe(true);
    if (!contrato.ok) return;
    expect(contrato.valor.origem).toBe('real');
    expect(contrato.valor.conteudo.plano).toBe('Sem contrato vigente');
  });

  it('T-403 · a leitura dos lançamentos aguardando aprovação não falha e vem vazia no seed', async () => {
    const leitor = criarLeitorDaGestaoSupabase(cliente, relogioDoAparelho);
    const lancamentos = await leitor.lerLancamentosAguardando?.(fazendaId);
    expect(lancamentos?.ok).toBe(true);
    expect(lancamentos?.ok === true && lancamentos.valor).toEqual([]);
  });
});
