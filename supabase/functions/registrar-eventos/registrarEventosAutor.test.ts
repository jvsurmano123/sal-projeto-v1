import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDosEventosRegistrados } from '@central/contratos';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste } from '@central/dominio/testes';
import { hashDoSegredo } from '../_compartilhado/segredoDoAparelho.ts';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarEventos } from './registrarEventos.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);
const SEGREDO = 'a'.repeat(43);
const SEGREDO_ERRADO = 'b'.repeat(43);
const HASH = await hashDoSegredo(SEGREDO);
const SESSAO = USUARIO_DE_TESTE.id;

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: IDS_DO_CAMPO.cochoBuriti,
    loteId: IDS_DO_CAMPO.loteGarrotes,
    suplementoId: IDS_DO_CAMPO.mineral,
    sacos: 5,
    instrucaoSacos: 1,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};

function remessa(...eventos: ReadonlyArray<unknown>) {
  return { fazendaId: IDS_DO_CAMPO.fazenda, aparelhoId: 'celular-a', segredoDoAparelho: SEGREDO, eventos };
}

function remessaSemSegredo(...eventos: ReadonlyArray<unknown>) {
  return { fazendaId: IDS_DO_CAMPO.fazenda, aparelhoId: 'celular-a', eventos };
}

async function enviar(funcao: ReturnType<typeof definirRegistrarEventos>, corpo: unknown) {
  const { status, corpo: resposta } = await chamarFuncao(funcao, corpo);
  const lida = esquemaDaResposta.parse(resposta);
  assert.equal(status, 200);
  assert.ok(lida.ok);
  return lida.dados.resultados.map(({ situacao, repeticao, erro }) => [situacao, repeticao, erro?.codigo ?? null]);
}

Deno.test('D-987 · D-986 · fila de outro autor no mesmo aparelho', async (t) => {
  await t.step('D-987 · o lançamento de outra pessoa entra quando o par existia antes', async () => {
    const outro = '01900000-0000-4000-8018-000000000099';
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('admin', [], {
      autores: { [outro]: { perfil: 'capataz' } },
      pares: [
        {
          aparelhoId: 'celular-a',
          usuarioId: outro,
          fazendaId: IDS_DO_CAMPO.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: HASH,
        },
        {
          aparelhoId: 'celular-a',
          usuarioId: SESSAO,
          fazendaId: IDS_DO_CAMPO.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: HASH,
        },
      ],
    });
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(DISTRIBUICAO, { autorId: outro })),
    );
    assert.deepEqual(resultados, [['aceito', 'primeira_vez', null]]);
    assert.equal(lancamentos.gravados()[0]?.autorId, outro);
  });

  await t.step('D-987 · sem o par, ou com o par depois do lançamento, o servidor recusa', async () => {
    const outro = '01900000-0000-4000-8018-000000000099';
    const semPar = montarServidorDoCampoEmMemoria('admin', [], { autores: { [outro]: { perfil: 'capataz' } } });
    assert.deepEqual(
      await enviar(
        definirRegistrarEventos(semPar.servidor),
        remessa(lancamentoDeTeste(DISTRIBUICAO, { autorId: outro })),
      ),
      [['nao_processado', 'primeira_vez', 'autor_fora_do_aparelho']],
    );
    const parDepois = montarServidorDoCampoEmMemoria('admin', [], {
      autores: { [outro]: { perfil: 'capataz' } },
      pares: [
        {
          aparelhoId: 'celular-a',
          usuarioId: outro,
          fazendaId: IDS_DO_CAMPO.fazenda,
          registradoEm: '2026-12-03T13:00:00.000Z',
          segredoHash: HASH,
        },
        {
          aparelhoId: 'celular-a',
          usuarioId: SESSAO,
          fazendaId: IDS_DO_CAMPO.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: HASH,
        },
      ],
    });
    assert.deepEqual(
      await enviar(
        definirRegistrarEventos(parDepois.servidor),
        remessa(lancamentoDeTeste(DISTRIBUICAO, { autorId: outro })),
      ),
      [['nao_processado', 'primeira_vez', 'autor_fora_do_aparelho']],
    );
  });

  await t.step('D-987 · sem segredo ou com o segredo errado o autor de outra pessoa é recusado', async () => {
    const outro = '01900000-0000-4000-8018-000000000099';
    const pares = [
      {
        aparelhoId: 'celular-a',
        usuarioId: outro,
        fazendaId: IDS_DO_CAMPO.fazenda,
        registradoEm: '2026-12-03T11:00:00.000Z',
        segredoHash: HASH,
      },
      {
        aparelhoId: 'celular-a',
        usuarioId: SESSAO,
        fazendaId: IDS_DO_CAMPO.fazenda,
        registradoEm: '2026-12-03T11:00:00.000Z',
        segredoHash: HASH,
      },
    ];
    const semSegredo = montarServidorDoCampoEmMemoria('admin', [], {
      autores: { [outro]: { perfil: 'capataz' } },
      pares,
    });
    assert.deepEqual(
      await enviar(
        definirRegistrarEventos(semSegredo.servidor),
        remessaSemSegredo(lancamentoDeTeste(DISTRIBUICAO, { autorId: outro })),
      ),
      [['nao_processado', 'primeira_vez', 'autor_fora_do_aparelho']],
    );
    const segredoErrado = montarServidorDoCampoEmMemoria('admin', [], {
      autores: { [outro]: { perfil: 'capataz' } },
      pares,
    });
    assert.deepEqual(
      await enviar(definirRegistrarEventos(segredoErrado.servidor), {
        ...remessa(lancamentoDeTeste(DISTRIBUICAO, { autorId: outro })),
        segredoDoAparelho: SEGREDO_ERRADO,
      }),
      [['nao_processado', 'primeira_vez', 'autor_fora_do_aparelho']],
    );
  });

  await t.step('D-986 · o lançamento de autor desativado vai para revisão', async () => {
    const outro = '01900000-0000-4000-8018-000000000099';
    const { servidor, lancamentos } = montarServidorDoCampoEmMemoria('admin', [], {
      autores: { [outro]: { perfil: 'capataz', ativo: false } },
      pares: [
        {
          aparelhoId: 'celular-a',
          usuarioId: outro,
          fazendaId: IDS_DO_CAMPO.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: HASH,
        },
        {
          aparelhoId: 'celular-a',
          usuarioId: SESSAO,
          fazendaId: IDS_DO_CAMPO.fazenda,
          registradoEm: '2026-12-03T11:00:00.000Z',
          segredoHash: HASH,
        },
      ],
    });
    const resultados = await enviar(
      definirRegistrarEventos(servidor),
      remessa(lancamentoDeTeste(DISTRIBUICAO, { autorId: outro })),
    );
    assert.deepEqual(resultados, [['em_revisao', 'primeira_vez', 'autor_desativado']]);
    assert.equal(lancamentos.gravados()[0]?.motivoDaRevisao?.codigo, 'autor_desativado');
  });
});
