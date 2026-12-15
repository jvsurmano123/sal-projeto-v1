import type { Database } from '@central/contratos';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarCanalDasPessoasSemEmail } from './pessoasSemEmailSupabase.ts';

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
  return { chamadas, canal: criarCanalDasPessoasSemEmail(cliente, () => APARELHO) };
}

const APARELHO = 'aparelho-0190f3a2-7c4e-7a10-9b1d-000000000e01';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-000000000f01';
const PESSOA = '0190f3a2-7c4e-7a10-9b1d-000000000a01';

describe('B3 · D-986 · pessoa sem e-mail pelas funções do servidor', () => {
  it('primeiro acesso manda usuário, código, senha nova e o id do aparelho à função pública e devolve concluído', async () => {
    const { chamadas, canal } = cenario(200, { ok: true, ['dados']: { concluido: true } });
    const feito = await canal.primeiroAcesso({ usuario: ' tonho ', codigo: '482913', novaSenha: 'senha-nova-123' });
    expect(feito).toEqual({ ok: true, valor: null });
    expect(chamadas).toEqual([
      {
        funcao: 'primeiro-acesso',
        corpo: { usuario: 'tonho', codigo: '482913', novaSenha: 'senha-nova-123', aparelhoId: APARELHO },
      },
    ]);
  });

  it('primeiro acesso recusado chega com o código genérico do servidor', async () => {
    const { canal } = cenario(400, { ok: false, erros: [{ codigo: 'primeiro_acesso_recusado' }] });
    const feito = await canal.primeiroAcesso({ usuario: 'tonho', codigo: '000000', novaSenha: 'senha-nova-123' });
    expect(feito).toEqual({ ok: false, erro: { codigo: 'primeiro_acesso_recusado' } });
  });

  it('nova senha provisória manda fazenda e pessoa e devolve o código novo', async () => {
    const { chamadas, canal } = cenario(200, { ok: true, ['dados']: { codigo: '615204' } });
    const feito = await canal.gerarNovaSenhaProvisoria({ fazendaId: FAZENDA, usuarioId: PESSOA });
    expect(feito).toEqual({ ok: true, valor: { codigo: '615204' } });
    expect(chamadas).toEqual([
      { funcao: 'gerar-nova-senha-provisoria', corpo: { fazendaId: FAZENDA, usuarioId: PESSOA } },
    ]);
  });
});
