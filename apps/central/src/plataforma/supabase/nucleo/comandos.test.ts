import { criarGeradorDeIdsFixosEmMemoria } from '@central/aplicacao/testes';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { criarComandosDoNucleo } from './comandos.ts';

const ID_NOVO = '019a0000-0000-7000-8000-0000000000aa';
const PEDIDO_DO_PASTO = { fazendaId: 'f1', retiroId: 'r1', nome: 'Pasto novo', areaFormada: 12 } as never;

function cenario(resposta: { data: unknown; error: unknown }) {
  const invoke = vi.fn((_funcao: string, _opcoes: unknown) => Promise.resolve(resposta));
  const cliente = { functions: { invoke } } as unknown as ClienteSupabase;
  return { invoke, comandos: criarComandosDoNucleo({ cliente, ids: criarGeradorDeIdsFixosEmMemoria([ID_NOVO]) }) };
}

const aceita = (dados: unknown = null) => ({ data: { ok: true, dados }, error: null });

const recusada = (codigo: string) => ({
  data: null,
  error: new FunctionsHttpError(new Response(JSON.stringify({ ok: false, erros: [{ codigo }] }), { status: 409 })),
});

const PUBLICAR = { fazendaId: 'f1', ano: 2026, versaoEsperada: 3 };

describe('comandos do núcleo pelas funções do servidor (D-840, ENG-070)', () => {
  it('a célula do PAN leva a revisão que a tela leu', async () => {
    const { invoke, comandos } = cenario(aceita());
    const celula = { suplementoId: 's1', consumo: 100 } as never;
    await comandos.editarCelulaDoPan({
      fazendaId: 'f1',
      ano: 2026,
      revisao: 7,
      categoria: 'garrote' as never,
      mes: 2,
      celula,
    });
    expect(invoke).toHaveBeenCalledWith('salvar-rascunho', {
      body: {
        tipo: 'pan',
        fazendaId: 'f1',
        ano: 2026,
        alteracao: { acao: 'editar_celula', revisao: 7, categoria: 'garrote', mes: 2, celula },
      },
    });
  });

  it('publicar leva a versão que a tela leu', async () => {
    const { invoke, comandos } = cenario(aceita());
    await comandos.publicarPan(PUBLICAR);
    expect(invoke).toHaveBeenCalledWith('publicar-documento', { body: { tipo: 'pan', ...PUBLICAR } });
  });

  it('cadastrar pasto gera o id no aparelho e devolve o mesmo id', async () => {
    const { invoke, comandos } = cenario(aceita());
    const resultado = await comandos.cadastrarPasto(PEDIDO_DO_PASTO);
    expect(resultado).toEqual({ ok: true, valor: { pastoId: ID_NOVO } });
    expect(invoke.mock.calls[0]?.[1]).toMatchObject({ body: { modo: 'cadastrar', pastoId: ID_NOVO } });
  });

  it.each(['rascunho_desatualizado', 'versao_desatualizada', 'sem_permissao'])('repassa %s à tela', async (codigo) => {
    const { comandos } = cenario(recusada(codigo));
    expect(await comandos.publicarPan(PUBLICAR)).toEqual({ ok: false, erro: { codigo } });
  });

  it.each([
    ['sem rede', { data: null, error: new FunctionsFetchError(new Error('rede')) }, 'sem_conexao'],
    ['defeito do servidor', recusada('defeito_interno'), 'falha_no_servidor'],
    ['resposta fora do contrato', { data: 'texto', error: null }, 'falha_no_servidor'],
    ['erro desconhecido', { data: null, error: new Error('x') }, 'falha_no_servidor'],
  ])('%s vira um código que a tela entende', async (_caso, resposta, codigo) => {
    const { comandos } = cenario(resposta);
    expect(await comandos.publicarPan(PUBLICAR)).toEqual({ ok: false, erro: { codigo } });
  });
});
