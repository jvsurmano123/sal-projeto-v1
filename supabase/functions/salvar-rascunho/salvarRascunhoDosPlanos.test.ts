import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoRascunhoSalvo } from '@central/contratos';
import {
  ANO,
  chamarFuncao,
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  DONO_DA_FAZENDA,
  FAZENDA,
  GERENTE_DA_FAZENDA,
  montarServidorDosDocumentosEmMemoria,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import {
  CALCARIO,
  CATEGORIA_VACA,
  PASTO_DA_AROEIRA,
  VACINA_AFTOSA,
} from '../_compartilhado/testes/planosDosDocumentosEmMemoria.ts';
import { definirSalvarRascunho } from './salvarRascunho.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoRascunhoSalvo);

const AFTOSA_EM_MAIO = {
  categoriaId: CATEGORIA_VACA,
  mes: 5,
  produtoId: VACINA_AFTOSA,
  dose: 2,
  unidadeDose: 'ml',
  obrigatorio: true,
};
const CALENDARIO = { tipo: 'calendario_sanitario', fazendaId: FAZENDA, ano: ANO, revisao: 0, itens: [AFTOSA_EM_MAIO] };

const CALAGEM = {
  id: '0190f3a2-7c4e-7a10-9b1d-0000000006e1',
  nome: 'Calagem das águas',
  insumoId: CALCARIO,
  doseKgHa: 2000,
  mes: 9,
  pastos: [{ pastoId: PASTO_DA_AROEIRA, areaHa: 40 }],
};
const TRATOS = { tipo: 'tratos', fazendaId: FAZENDA, ano: ANO, revisao: 0, operacoes: [CALAGEM] };

function montar(perfil: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const cenario = montarServidorDosDocumentosEmMemoria(perfil);
  return { ...cenario, salvar: definirSalvarRascunho(cenario.servidor) };
}

Deno.test('D-353 · D-327 · D-724 · ENG-103 · salvar-rascunho do calendário sanitário e dos tratos', async (t) => {
  await t.step('D-353 · o calendário do ano é salvo inteiro: 200 com a revisão nova', async () => {
    const { salvar, calendarios } = montar();

    const { status, corpo } = await chamarFuncao(salvar, CALENDARIO);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { tipo: 'calendario_sanitario', versaoVigente: null, baseadoNa: null, revisao: 1 },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.deepEqual(calendarios.guardados.at(-1)?.documento.rascunho?.conteudo, { itens: [AFTOSA_EM_MAIO] });
  });

  await t.step('D-327 · o plano de tratos do ano é salvo inteiro', async () => {
    const { salvar, planosDeTratos } = montar(CONSULTOR_SECUNDARIO);

    const { status, corpo } = await chamarFuncao(salvar, TRATOS);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { tipo: 'tratos', versaoVigente: null, baseadoNa: null, revisao: 1 },
    });
    assert.deepEqual(planosDeTratos.guardados.at(-1)?.documento.rascunho?.conteudo, { operacoes: [CALAGEM] });
  });

  for (const corpo of [CALENDARIO, TRATOS]) {
    await t.step(`D-724 · duas gravações de ${corpo.tipo} sobre a mesma revisão: a segunda recebe 409`, async () => {
      const { salvar, calendarios, planosDeTratos } = montar();

      const [primeira, segunda] = await Promise.all([chamarFuncao(salvar, corpo), chamarFuncao(salvar, corpo)]);

      assert.deepEqual([primeira.status, segunda.status], [200, 409]);
      assert.deepEqual(segunda.corpo, { ok: false, erros: [{ codigo: 'rascunho_desatualizado' }] });
      assert.equal(calendarios.guardados.length + planosDeTratos.guardados.length, 1);
    });
  }

  await t.step('produto que não é sanitário da fazenda: 422 com o campo do item', async () => {
    const { salvar, calendarios } = montar();

    const { status, corpo } = await chamarFuncao(salvar, {
      ...CALENDARIO,
      itens: [{ ...AFTOSA_EM_MAIO, produtoId: CALCARIO }],
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'produto_sanitario_fora_da_fazenda', campo: 'itens.0.produtoId' }],
    });
    assert.deepEqual(calendarios.guardados, []);
  });

  await t.step('área acima da oficial do pasto: 422 com o campo da área', async () => {
    const { salvar } = montar();

    const { status, corpo } = await chamarFuncao(salvar, {
      ...TRATOS,
      operacoes: [{ ...CALAGEM, pastos: [{ pastoId: PASTO_DA_AROEIRA, areaHa: 40.5 }] }],
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'area_acima_da_oficial', campo: 'operacoes.0.pastos.0.areaHa' }],
    });
  });

  for (const [descricao, corpo, campo] of [
    ['dose zero', { ...CALENDARIO, itens: [{ ...AFTOSA_EM_MAIO, dose: 0 }] }, 'itens.0.dose'],
    [
      'unidade desconhecida',
      { ...CALENDARIO, itens: [{ ...AFTOSA_EM_MAIO, unidadeDose: 'kg' }] },
      'itens.0.unidadeDose',
    ],
    ['mês 13', { ...CALENDARIO, itens: [{ ...AFTOSA_EM_MAIO, mes: 13 }] }, 'itens.0.mes'],
    ['operação sem pasto', { ...TRATOS, operacoes: [{ ...CALAGEM, pastos: [] }] }, 'operacoes.0.pastos'],
    ['nome em branco', { ...TRATOS, operacoes: [{ ...CALAGEM, nome: '  ' }] }, 'operacoes.0.nome'],
    ['id da operação fora do formato', { ...TRATOS, operacoes: [{ ...CALAGEM, id: 'calagem' }] }, 'operacoes.0.id'],
  ] as const) {
    await t.step(`contrato · ${descricao}: 400 no campo ${campo}`, async () => {
      const { salvar } = montar();

      const { status, corpo: resposta } = await chamarFuncao(salvar, corpo);

      const lida = esquemaDaResposta.parse(resposta);
      assert.equal(status, 400);
      assert.deepEqual(lida.ok ? [] : lida.erros.map((erro) => erro.campo), [campo]);
    });
  }

  await t.step('contrato · sem a revisão lida: 400', async () => {
    const { salvar } = montar();
    const semRevisao = Object.fromEntries(Object.entries(TRATOS).filter(([campo]) => campo !== 'revisao'));

    assert.equal((await chamarFuncao(salvar, semRevisao)).status, 400);
  });

  for (const [nome, perfil, codigo] of [
    ['gerente da fazenda', GERENTE_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['dono da fazenda', DONO_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['consultor de outra fazenda', CONSULTOR_DE_OUTRA_FAZENDA, 'sem_vinculo_com_a_fazenda'],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    for (const corpo of [CALENDARIO, TRATOS]) {
      await t.step(`D-058 · ${nome} não salva ${corpo.tipo}: 403 ${codigo}`, async () => {
        const { salvar, calendarios, planosDeTratos } = montar(perfil);

        const resposta = await chamarFuncao(salvar, corpo);

        assert.equal(resposta.status, 403);
        assert.deepEqual(resposta.corpo, { ok: false, erros: [{ codigo }] });
        assert.deepEqual([calendarios.guardados, planosDeTratos.guardados], [[], []]);
      });
    }
  }

  await t.step('sem sessão: 401 e nada salvo', async () => {
    const { salvar, calendarios } = montar();

    assert.equal((await chamarFuncao(salvar, CALENDARIO, '')).status, 401);
    assert.deepEqual(calendarios.guardados, []);
  });
});
