import assert from 'node:assert/strict';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste } from '@central/dominio/testes';
import type { GravacaoDoLancamento, MotivoDaRevisao } from '@central/aplicacao';
import { z } from 'zod';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDosLancamentosSupabase } from './repositorioDosLancamentosSupabase.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

const AUTOR = '00000000-0000-4000-8018-0000000000a1';
const DECLARADO = '00000000-0000-4000-8018-0000000000b2';

const corpoDaGravacao = z.object({ p_detalhe: z.object({ autor_declarado: z.string().optional() }) });

function gravacao(motivoDaRevisao: MotivoDaRevisao | null): GravacaoDoLancamento {
  return {
    lancamento: lancamentoDeTeste(DISTRIBUICAO),
    autorId: AUTOR,
    sessaoId: '00000000-0000-4000-8018-0000000000c3',
    aparelhoId: 'celular-a',
    segredoHash: 'a'.repeat(64),
    decisao: 'em_revisao',
    motivoDaRevisao,
    agregados: [],
    efeitos: null,
    sequencia: 0,
  };
}

async function gravar(motivoDaRevisao: MotivoDaRevisao | null) {
  let pedidos: ReadonlyArray<{ readonly corpo: unknown }> = [];
  let resultado: Awaited<ReturnType<ReturnType<typeof criarRepositorioDosLancamentosSupabase>['gravar']>> | undefined;
  await comPostgrestFalso(
    {
      'rpc/gravar_lancamento_do_campo_em_nome': () => Response.json({ situacao: 'em_revisao', repetido: false }),
    },
    async (url, recebidos) => {
      const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
      resultado = await criarRepositorioDosLancamentosSupabase(cliente).gravar(gravacao(motivoDaRevisao));
      pedidos = recebidos;
    },
  );
  return { pedidos, resultado };
}

Deno.test('D-987 · repositório dos lançamentos no Supabase', async (t) => {
  await t.step('mantém o autor declarado e só usa o autor efetivo quando ele falta', async () => {
    const comDeclarado = await gravar({
      codigo: 'autor_desativado',
      motivo: 'autor_desativado',
      autor_declarado: DECLARADO,
    });
    assert.equal(comDeclarado.resultado?.ok, true);
    const corpoComDeclarado = corpoDaGravacao.parse(comDeclarado.pedidos[0]?.corpo);
    assert.equal(corpoComDeclarado.p_detalhe.autor_declarado, DECLARADO);

    const semDeclarado = await gravar(null);
    assert.equal(semDeclarado.resultado?.ok, true);
    const corpoSemDeclarado = corpoDaGravacao.parse(semDeclarado.pedidos[0]?.corpo);
    assert.equal(corpoSemDeclarado.p_detalhe.autor_declarado, AUTOR);
  });
});
