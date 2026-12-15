import type { Database } from '@central/contratos';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarGravadorDaConfiguracao } from './gravadorDaConfiguracao.ts';

type Chamada = { readonly funcao: string; readonly corpo: unknown };

function cenario(status: number, corpo: unknown) {
  const chamadas: Chamada[] = [];
  const fetch = async (entrada: RequestInfo | URL, opcoes?: RequestInit) => {
    const url = new URL(entrada instanceof Request ? entrada.url : entrada);
    const texto = typeof opcoes?.body === 'string' ? opcoes.body : 'null';
    chamadas.push({ funcao: url.pathname.replace('/functions/v1/', ''), corpo: JSON.parse(texto) });
    const resposta = new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
    return Promise.resolve(resposta);
  };
  const cliente = createClient<Database, 'central'>('http://127.0.0.1:54321', 'chave-anon-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  const gravador = criarGravadorDaConfiguracao(cliente, { gerar: () => 'chave-1' });
  return { chamadas, gravador };
}

describe('gravação das configurações da fazenda pela função do servidor (T-284)', () => {
  it('E8 · manda o peso e a capacidade em kg, sem conversão, com a chave do comando', async () => {
    const { chamadas, gravador } = cenario(200, { ok: true, ['dados']: { id: 'f1', versao: 1 } });
    const salvo = await gravador.salvar({
      fazendaId: 'f1',
      pesoDoSacoKg: 30,
      capacidadeDoVeiculoKg: 6000,
    });
    expect(salvo.ok).toBe(true);
    expect(chamadas).toEqual([
      {
        funcao: 'salvar-configuracao-fazenda',
        corpo: {
          chave: 'chave-1',
          id: 'f1',
          comando: {
            tipo: 'salvar',
            configuracao: { fazendaId: 'f1', pesoDoSacoKg: 30, capacidadeDoVeiculoKg: 6000 },
          },
        },
      },
    ]);
  });

  it('a recusa do servidor chega à tela com o código', async () => {
    const { gravador } = cenario(403, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
    const salvo = await gravador.salvar({
      fazendaId: 'f1',
      pesoDoSacoKg: 30,
      capacidadeDoVeiculoKg: 6000,
    });
    expect(salvo).toEqual({ ok: false, erro: { codigo: 'acao_fora_do_perfil' } });
  });
});
