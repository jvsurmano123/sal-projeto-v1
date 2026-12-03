import assert from 'node:assert/strict';
import { carteiraDasLinhas, resultadoDaGravacaoRegional } from './repositoriosDaGestaoRegionalSupabase.ts';

const HOJE = '2026-12-03';

type Periodo = { readonly inicio: string; readonly fim: string | null };

function fixa(consultor: string, tipo: string, { inicio, fim }: Periodo) {
  return { consultor_id: consultor, tipo, inicio, fim, temporaria: false };
}

function temporaria(consultor: string, { inicio, fim }: Periodo) {
  return { consultor_id: consultor, tipo: 'responsavel', inicio, fim, temporaria: true };
}

Deno.test('repositórios da gestão regional no Supabase', async (t) => {
  await t.step('D-342 · a carteira lê o responsável fixo, o secundário e a troca temporária em curso', () => {
    const carteira = carteiraDasLinhas(
      'c1',
      {
        fazendas: [{ id: 'f1' }, { id: 'f2' }],
        atribuicoes: [
          fixa('antiga', 'responsavel', { inicio: '2025-01-01', fim: '2026-01-01' }),
          fixa('ana', 'responsavel', { inicio: '2026-01-01', fim: null }),
          fixa('bruno', 'secundario', { inicio: '2026-01-01', fim: null }),
          temporaria('carla', { inicio: '2026-12-01', fim: '2026-12-20' }),
        ],
        comandos: 2,
      },
      HOJE,
    );
    assert.deepEqual(carteira, {
      id: 'c1',
      versao: 3,
      fazendaIds: ['f1', 'f2'],
      responsavelId: 'ana',
      secundarioId: 'bruno',
      trocaTemporaria: { consultorId: 'carla', inicio: '2026-12-01', fim: '2026-12-20' },
    });
  });

  await t.step('cliente sem atribuição fica sem responsável e na versão 1', () => {
    const vazia = carteiraDasLinhas('c1', { fazendas: [], atribuicoes: [], comandos: 0 }, HOJE);
    assert.deepEqual(vazia, {
      id: 'c1',
      versao: 1,
      fazendaIds: [],
      responsavelId: null,
      secundarioId: null,
      trocaTemporaria: null,
    });
  });

  await t.step('erros do banco viram falhas da gravação', () => {
    const erro = (code: string, message = '') => ({ error: { code, message }, status: 400 });
    assert.deepEqual(resultadoDaGravacaoRegional({ error: null, status: 200 }), { ok: true, valor: null });
    assert.deepEqual(resultadoDaGravacaoRegional(erro('23505', 'resposta_de_satisfacao_uma_por_trimestre_uq')), {
      ok: false,
      erro: { codigo: 'registro_recusado' },
    });
    assert.deepEqual(resultadoDaGravacaoRegional(erro('23505')), { ok: false, erro: { codigo: 'chave_reutilizada' } });
    assert.deepEqual(resultadoDaGravacaoRegional(erro('40001')), {
      ok: false,
      erro: { codigo: 'registro_desatualizado' },
    });
    assert.deepEqual(resultadoDaGravacaoRegional(erro('23514')), { ok: false, erro: { codigo: 'registro_recusado' } });
    assert.deepEqual(resultadoDaGravacaoRegional(erro('XX000')), { ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
});
