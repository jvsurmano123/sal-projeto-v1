import type { Database } from '@central/contratos';
import { paraInstante } from '@central/dominio';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarLeitorDaGestaoRegionalSupabase } from './leitorDaGestaoRegionalSupabase.ts';
import { criarLeitorDaGestaoSupabase } from './leitorDaGestaoSupabase.ts';

const RELOGIO = { agora: () => paraInstante(Date.parse('2026-12-15T12:00:00Z')) };

function clienteQueAnota(papel: 'gestor' | 'diretoria') {
  const enderecos: string[] = [];
  const cliente = createClient<Database, 'central'>('https://projeto.supabase.co', 'chave-publica-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (entrada) => {
        const endereco = entrada instanceof Request ? entrada.url : entrada.toString();
        enderecos.push(endereco);
        return Promise.resolve(Response.json(endereco.includes('/rpc/sou_da_diretoria') ? papel === 'diretoria' : []));
      },
    },
  });
  const consultouOValor = () => enderecos.some((endereco) => endereco.includes('/rest/v1/contrato_valor'));
  return { cliente, consultouOValor };
}

describe('D-1038 · a mensalidade do contrato só é lida pela diretoria', () => {
  it('o gestor lê os contratos e o histórico sem consultar o valor; a mensalidade fica nula', async () => {
    const { cliente, consultouOValor } = clienteQueAnota('gestor');
    const leitor = criarLeitorDaGestaoSupabase(cliente, RELOGIO);
    expect(await leitor.lerContratos()).toEqual({ ok: true, valor: [] });
    const historico = await leitor.lerHistoricoDoContrato?.('contrato-1');
    expect(historico).toEqual({ ok: true, valor: { valores: [], arquivos: [] } });
    expect(consultouOValor()).toBe(false);
  });

  it('a carga da região do gestor não consulta o valor do contrato', async () => {
    const { cliente, consultouOValor } = clienteQueAnota('gestor');
    await criarLeitorDaGestaoRegionalSupabase(cliente, RELOGIO).lerDistribuicao();
    expect(consultouOValor()).toBe(false);
  });

  it('a diretoria consulta o valor do contrato nos dois leitores', async () => {
    const daGestao = clienteQueAnota('diretoria');
    await criarLeitorDaGestaoSupabase(daGestao.cliente, RELOGIO).lerContratos();
    expect(daGestao.consultouOValor()).toBe(true);
    const daRegiao = clienteQueAnota('diretoria');
    await criarLeitorDaGestaoRegionalSupabase(daRegiao.cliente, RELOGIO).lerDistribuicao();
    expect(daRegiao.consultouOValor()).toBe(true);
  });
});
