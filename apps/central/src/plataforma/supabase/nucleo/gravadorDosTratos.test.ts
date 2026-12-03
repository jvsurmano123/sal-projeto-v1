import type { Database } from '@central/contratos';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarGravadorDosTratos } from './gravadorDosTratos.ts';

type Chamada = { readonly funcao: string; readonly corpo: unknown };

const OPERACAO = {
  id: null,
  nome: 'Calagem dez/26',
  insumoId: 'i1',
  doseKgHa: 1200,
  mes: 10,
  pastos: [{ pastoId: 'p1', areaHa: 48.5 }],
} as const;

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
  return { chamadas, gravador: criarGravadorDosTratos(cliente) };
}

describe('gravação dos tratos pelas funções do servidor (T-233)', () => {
  it('salvar manda o rascunho inteiro e gera id para a operação nova', async () => {
    const { chamadas, gravador } = cenario(200, { ok: true, ['dados']: { revisao: 2 } });
    const salvo = await gravador.salvarRascunho({ fazendaId: 'f1', ano: 2027, revisao: 1, operacoes: [OPERACAO] });
    expect(salvo.ok).toBe(true);
    expect(chamadas).toHaveLength(1);
    const chamada = chamadas[0];
    expect(chamada?.funcao).toBe('salvar-rascunho');
    const idGerado: unknown = expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(chamada?.corpo).toEqual({
      tipo: 'tratos',
      fazendaId: 'f1',
      ano: 2027,
      revisao: 1,
      operacoes: [
        {
          id: idGerado,
          nome: 'Calagem dez/26',
          insumoId: 'i1',
          doseKgHa: 1200,
          mes: 10,
          pastos: [{ pastoId: 'p1', areaHa: 48.5 }],
        },
      ],
    });
  });

  it('mantém o id da operação que já existe no plano', async () => {
    const { chamadas, gravador } = cenario(200, { ok: true, ['dados']: { revisao: 2 } });
    await gravador.salvarRascunho({
      fazendaId: 'f1',
      ano: 2027,
      revisao: 1,
      operacoes: [{ ...OPERACAO, id: 'operacao-1' }],
    });
    expect(chamadas[0]?.corpo).toMatchObject({ operacoes: [{ id: 'operacao-1' }] });
  });

  it('publicar leva a versão que a tela leu', async () => {
    const { chamadas, gravador } = cenario(200, { ok: true, ['dados']: { versao: 3 } });
    await gravador.publicar({ fazendaId: 'f1', ano: 2027, versaoEsperada: 2 });
    expect(chamadas).toEqual([
      {
        funcao: 'publicar-documento',
        corpo: { tipo: 'tratos', fazendaId: 'f1', ano: 2027, versaoEsperada: 2 },
      },
    ]);
  });

  it('a recusa do servidor chega à tela com o código', async () => {
    const { gravador } = cenario(409, { ok: false, erros: [{ codigo: 'versao_desatualizada' }] });
    const publicado = await gravador.publicar({ fazendaId: 'f1', ano: 2027, versaoEsperada: 0 });
    expect(publicado).toEqual({ ok: false, erro: { codigo: 'versao_desatualizada' } });
  });
});
