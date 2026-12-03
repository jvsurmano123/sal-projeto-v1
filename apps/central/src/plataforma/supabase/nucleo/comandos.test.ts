import type { Database } from '@central/contratos';
import { CONSULTOR_RESPONSAVEL, criarGeradorDeIdsFixosEmMemoria } from '@central/aplicacao/testes';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { criarComandosDoNucleo } from './comandos.ts';

const ID_NOVO = '019a0000-0000-7000-8000-0000000000aa';
const ENDERECO_DE_TESTE = 'http://127.0.0.1:54321';
const PUBLICAR = { fazendaId: 'f1', ano: 2026, versaoEsperada: 3 };

type Chamada = { readonly funcao: string; readonly corpo: unknown };

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

const aceita = () => json({ ok: true, ['dados']: null });

const recusada = (codigo: string) => () => json({ ok: false, erros: [{ codigo }] }, 409);

function cenario(responder: () => Response) {
  const chamadas: Chamada[] = [];
  const fetch = async (entrada: RequestInfo | URL, opcoes?: RequestInit) => {
    const url = new URL(entrada instanceof Request ? entrada.url : entrada);
    const texto = typeof opcoes?.body === 'string' ? opcoes.body : 'null';
    chamadas.push({ funcao: url.pathname.replace('/functions/v1/', ''), corpo: JSON.parse(texto) });
    return Promise.resolve(responder());
  };
  const cliente = createClient<Database, 'central'>(ENDERECO_DE_TESTE, 'chave-anon-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  return { chamadas, comandos: criarComandosDoNucleo({ cliente, ids: criarGeradorDeIdsFixosEmMemoria([ID_NOVO]) }) };
}

describe('comandos do núcleo pelas funções do servidor (D-840, ENG-070)', () => {
  it('a célula do PAN leva a revisão que a tela leu', async () => {
    const { chamadas, comandos } = cenario(aceita);
    const celula = { tipo: 'suplemento' as const, suplementoId: 's1', consumo: 100 };
    await comandos.editarCelulaDoPan({ fazendaId: 'f1', ano: 2026, revisao: 7, categoria: 'garrote', mes: 2, celula });
    expect(chamadas).toEqual([
      {
        funcao: 'salvar-rascunho',
        corpo: {
          tipo: 'pan',
          fazendaId: 'f1',
          ano: 2026,
          alteracao: { acao: 'editar_celula', revisao: 7, categoria: 'garrote', mes: 2, celula },
        },
      },
    ]);
  });

  it('publicar leva a versão que a tela leu', async () => {
    const { chamadas, comandos } = cenario(aceita);
    await comandos.publicarPan(PUBLICAR);
    expect(chamadas).toEqual([{ funcao: 'publicar-documento', corpo: { tipo: 'pan', ...PUBLICAR } }]);
  });

  it('cadastrar pasto gera o id no aparelho e devolve o mesmo id', async () => {
    const { chamadas, comandos } = cenario(aceita);
    const pedido = {
      fazendaId: 'f1',
      retiroId: 'r1',
      nome: 'Pasto novo',
      areaFormada: 12,
      usuario: CONSULTOR_RESPONSAVEL,
    };
    expect(await comandos.cadastrarPasto(pedido)).toEqual({ ok: true, valor: { pastoId: ID_NOVO } });
    expect(chamadas[0]).toMatchObject({ funcao: 'guardar-pasto', corpo: { modo: 'cadastrar', pastoId: ID_NOVO } });
  });

  it.each(['rascunho_desatualizado', 'versao_desatualizada', 'sem_permissao'])('repassa %s à tela', async (codigo) => {
    const { comandos } = cenario(recusada(codigo));
    expect(await comandos.publicarPan(PUBLICAR)).toEqual({ ok: false, erro: { codigo } });
  });

  it.each([
    [
      'sem rede',
      () => {
        throw new TypeError('fetch failed');
      },
      'sem_conexao',
    ],
    ['defeito do servidor', recusada('defeito_interno'), 'falha_no_servidor'],
    ['resposta fora do contrato', () => new Response('texto', { status: 200 }), 'falha_no_servidor'],
    ['erro desconhecido', () => json({ inesperado: true }, 500), 'falha_no_servidor'],
  ])('%s vira um código que a tela entende', async (_caso, responder, codigo) => {
    const { comandos } = cenario(responder);
    expect(await comandos.publicarPan(PUBLICAR)).toEqual({ ok: false, erro: { codigo } });
  });
});
