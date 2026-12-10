import assert from 'node:assert/strict';
import { ligarCasosDeUsoDasFormulas, type ServidorDasFormulas } from '../_compartilhado/formulas.ts';
import { criarRepositorioDasFormulasEmMemoria } from '@central/aplicacao/testes';
import { sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { chamarFuncao } from '../_compartilhado/testes/documentosEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirSalvarFormula } from './salvarFormula.ts';

const FAZENDA = 'f1111111-1111-4111-8111-111111111111';
const INSUMO = 'f2222222-2222-4222-8222-222222222222';
const SUPLEMENTO = '00000000-0000-4000-8000-000000000001';

const CONSULTOR: UsuarioParaAutorizar = {
  id: USUARIO_DE_TESTE.id,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

const ADMIN: UsuarioParaAutorizar = {
  id: USUARIO_DE_TESTE.id,
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  equipeMaxima: [],
};

function montar(perfil: UsuarioParaAutorizar = CONSULTOR) {
  const repositorio = criarRepositorioDasFormulasEmMemoria();
  const servidor: ServidorDasFormulas = {
    lerUsuarioParaAutorizar: () => Promise.resolve(perfil),
    lerFormulas: () => Promise.resolve(sucesso(repositorio.atuais())),
    casosDeUsoDoAutor: () => ligarCasosDeUsoDasFormulas(repositorio),
  };
  return { repositorio, salvarFormula: definirSalvarFormula(servidor) };
}

const CRIAR = {
  acao: 'criar',
  fazendaId: FAZENDA,
  suplemento: { nome: 'Mineral 80', tipo: 'mineral', consumoReferenciaGramas: 80 },
  ingredientes: [{ insumoFazendaId: INSUMO, inclusao: 1 }],
  lotes: ['f3333333-3333-4333-8333-333333333333'],
};

Deno.test('D-084 · D-085 · salvar-formula grava a fórmula pela função própria', async (t) => {
  await t.step('o consultor cria o suplemento com a v1', async () => {
    const { repositorio, salvarFormula } = montar();

    const { status, corpo } = await chamarFuncao(salvarFormula, CRIAR);

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { suplementoId: SUPLEMENTO, versao: 1 } });
    assert.equal(repositorio.atuais().length, 1);
  });

  await t.step('a nova versão entra pelo consultor', async () => {
    const { repositorio, salvarFormula } = montar();
    await chamarFuncao(salvarFormula, CRIAR);

    const { status, corpo } = await chamarFuncao(salvarFormula, {
      acao: 'versao',
      fazendaId: FAZENDA,
      suplementoId: SUPLEMENTO,
      ingredientes: [{ insumoFazendaId: INSUMO, inclusao: 1 }],
      motivo: 'manual',
      versaoEsperada: 2,
    });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { suplementoId: SUPLEMENTO, versao: 2 } });
    assert.equal(repositorio.versoesDe(SUPLEMENTO).length, 2);
  });

  await t.step('D-308 · a versão fora de ordem vira 409', async () => {
    const { salvarFormula } = montar();
    await chamarFuncao(salvarFormula, CRIAR);

    const { status, corpo } = await chamarFuncao(salvarFormula, {
      acao: 'versao',
      fazendaId: FAZENDA,
      suplementoId: SUPLEMENTO,
      ingredientes: [{ insumoFazendaId: INSUMO, inclusao: 1 }],
      motivo: 'manual',
      versaoEsperada: 9,
    });

    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'versao_fora_de_ordem' }] });
  });

  await t.step('escolher os lotes troca os lotes da fórmula', async () => {
    const { repositorio, salvarFormula } = montar();
    await chamarFuncao(salvarFormula, CRIAR);

    const { status } = await chamarFuncao(salvarFormula, {
      acao: 'lotes',
      fazendaId: FAZENDA,
      suplementoId: SUPLEMENTO,
      lotes: ['f4444444-4444-4444-8444-444444444444'],
    });

    assert.equal(status, 200);
    assert.deepEqual(repositorio.atuais()[0]?.lotes, ['f4444444-4444-4444-8444-444444444444']);
  });

  await t.step('excluir inativa o suplemento sem PAN publicado', async () => {
    const { repositorio, salvarFormula } = montar();
    await chamarFuncao(salvarFormula, CRIAR);

    const { status, corpo } = await chamarFuncao(salvarFormula, {
      acao: 'excluir',
      fazendaId: FAZENDA,
      suplementoId: SUPLEMENTO,
    });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { suplementoId: null, versao: 0 } });
    assert.equal(repositorio.atuais().length, 0);
  });

  await t.step('D-090 · aceitar a sugestão cria a versão do ajuste do fechamento', async () => {
    const { repositorio, salvarFormula } = montar();
    await chamarFuncao(salvarFormula, CRIAR);

    const { status, corpo } = await chamarFuncao(salvarFormula, {
      acao: 'sugestao',
      fazendaId: FAZENDA,
      suplementoId: SUPLEMENTO,
      decisao: 'aceita',
      versaoEsperada: 2,
      sugestao: {
        categoriaId: 'garrote',
        suplemento: 'Mineral 80',
        nucleoGramasPorCabeca: 340,
        nucleoDePct: 40,
        nucleoParaPct: 52,
        versaoNova: 2,
        ingredientes: [{ nome: INSUMO, deKgPorT: 400, paraKgPorT: 520 }],
      },
    });

    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { suplementoId: SUPLEMENTO, versao: 2 } });
    assert.equal(repositorio.versoesDe(SUPLEMENTO).at(-1)?.motivo, 'ajuste_fechamento');
  });

  await t.step('D-085 · o admin da fazenda não grava fórmula: 403', async () => {
    const { repositorio, salvarFormula } = montar(ADMIN);

    const { status, corpo } = await chamarFuncao(salvarFormula, CRIAR);

    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_permissao' }] });
    assert.equal(repositorio.atuais().length, 0);
  });
});
