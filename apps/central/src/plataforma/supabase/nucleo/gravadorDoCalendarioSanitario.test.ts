import type { Database } from '@central/contratos';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarGravadorDoCalendarioSanitario } from './gravadorDoCalendarioSanitario.ts';

type Chamada = { readonly funcao: string; readonly corpo: unknown };

const ITEM = { categoriaId: 'c1', mes: 3, produtoId: 'p1', dose: 5, unidadeDose: 'ml', obrigatorio: true } as const;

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
  return { chamadas, gravador: criarGravadorDoCalendarioSanitario(cliente) };
}

describe('gravação do calendário sanitário pelas funções do servidor (D-353)', () => {
  it('salvar manda o rascunho inteiro com a revisão lida', async () => {
    const { chamadas, gravador } = cenario(200, { ok: true, ['dados']: { revisao: 4 } });
    const salvo = await gravador.salvarRascunho({ fazendaId: 'f1', ano: 2027, revisao: 3, itens: [ITEM] });
    expect(salvo.ok).toBe(true);
    expect(chamadas).toEqual([
      {
        funcao: 'salvar-rascunho',
        corpo: { tipo: 'calendario_sanitario', fazendaId: 'f1', ano: 2027, revisao: 3, itens: [ITEM] },
      },
    ]);
  });

  it('publicar leva a versão que a tela leu', async () => {
    const { chamadas, gravador } = cenario(200, { ok: true, ['dados']: { versao: 2 } });
    await gravador.publicar({ fazendaId: 'f1', ano: 2027, versaoEsperada: 1 });
    expect(chamadas).toEqual([
      {
        funcao: 'publicar-documento',
        corpo: { tipo: 'calendario_sanitario', fazendaId: 'f1', ano: 2027, versaoEsperada: 1 },
      },
    ]);
  });

  it('a recusa do servidor chega à tela com o código', async () => {
    const { gravador } = cenario(409, { ok: false, erros: [{ codigo: 'rascunho_desatualizado' }] });
    const salvo = await gravador.salvarRascunho({ fazendaId: 'f1', ano: 2027, revisao: 0, itens: [] });
    expect(salvo).toEqual({ ok: false, erro: { codigo: 'rascunho_desatualizado' } });
  });
});
