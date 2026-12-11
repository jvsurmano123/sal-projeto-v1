import assert from 'node:assert/strict';
import {
  comporCadastroDosPastos,
  comporDocumentosDoNucleo,
  comporEstoqueDaFazenda,
  comporPadroesMaxima,
  comporRevisaoDaImportacao,
  comporServidor,
} from './composicao.ts';
import type { RastreadorDeErros } from '@central/aplicacao';

const RASTREIO_DE_TESTE: RastreadorDeErros = { capturar: () => Promise.resolve(undefined) };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const AMBIENTE_DE_TESTE = {
  urlDoSupabase: 'http://127.0.0.1:54321',
  chaveAnonima: 'chave-anon-de-teste',
  chaveDeServico: 'chave-de-servico-de-teste',
};

Deno.test('ADR 0010 · ENG-214 · a composição do servidor entrega as dependências do manipulador', async (t) => {
  const dependencias = comporServidor(AMBIENTE_DE_TESTE, RASTREIO_DE_TESTE);

  await t.step('D-740 · a sessão e o segundo fator são conferidos pelos adaptadores do Supabase', () => {
    assert.equal(typeof dependencias.verificarSessao, 'function');
    assert.equal(typeof dependencias.exigeSegundoFator, 'function');
  });

  await t.step('ENG-152 · sem SENTRY_DSN o rastreio do servidor fica desligado', async () => {
    assert.equal(await dependencias.rastrearErro.capturar(new Error('falhou')), undefined);
  });

  await t.step('cada requisição ganha um id uuid novo', () => {
    const primeiro = dependencias.novoIdDeRequisicao();
    assert.match(primeiro, UUID);
    assert.notEqual(dependencias.novoIdDeRequisicao(), primeiro);
  });

  await t.step('o relógio do servidor mede a duração em milissegundos, sem voltar no tempo', () => {
    const inicio = dependencias.agoraEmMs();
    assert.ok(dependencias.agoraEmMs() >= inicio);
  });
});

Deno.test(
  'ADR 0010 · ENG-214 · #344 · T-602 · a composição liga os casos de uso dos padrões Máxima e das forrageiras ao autor da requisição',
  () => {
    const servidor = comporPadroesMaxima(AMBIENTE_DE_TESTE);
    const casosDeUso = servidor.casosDeUsoDoAutor('0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70');

    assert.equal(typeof servidor.lerUsuarioParaAutorizar, 'function');
    assert.deepEqual(Object.keys(casosDeUso).sort(), [
      'ajustarPadraoDaFazenda',
      'editarForrageiras',
      'editarPadraoDeManejo',
      'publicarForrageiras',
      'publicarPadrao',
    ]);
  },
);

Deno.test('ADR 0010 · ENG-214 · D-820 · a composição liga o cadastro dos pastos', () => {
  const servidor = comporCadastroDosPastos(AMBIENTE_DE_TESTE);

  assert.deepEqual(Object.keys(servidor).sort(), [
    'alterarCadastroDoPasto',
    'cadastrarPasto',
    'inativarPastos',
    'lerUsuarioParaAutorizar',
  ]);
});

Deno.test('ADR 0010 · ENG-214 · D-111 · a composição liga o estoque da fazenda', () => {
  const servidor = comporEstoqueDaFazenda(AMBIENTE_DE_TESTE);

  assert.deepEqual(Object.keys(servidor).sort(), [
    'completarPrecoDaEntrada',
    'criarInsumoDoCatalogo',
    'lerUsuarioParaAutorizar',
  ]);
});

Deno.test('ADR 0010 · ENG-214 · D-830 · a composição liga a conclusão da revisão da importação', () => {
  const servidor = comporRevisaoDaImportacao(AMBIENTE_DE_TESTE);

  assert.deepEqual(Object.keys(servidor).sort(), ['concluirRevisaoDaImportacao', 'lerUsuarioParaAutorizar']);
});

Deno.test(
  'ADR 0010 · ENG-214 · a composição liga os casos de uso dos documentos do núcleo ao autor da requisição',
  () => {
    const servidor = comporDocumentosDoNucleo(AMBIENTE_DE_TESTE);
    const casosDeUso = servidor.casosDeUsoDoAutor('0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70');

    assert.deepEqual(
      [typeof servidor.lerUsuarioParaAutorizar, typeof servidor.lerFazenda, typeof servidor.lerVersaoVigente],
      ['function', 'function', 'function'],
    );
    assert.deepEqual(Object.keys(casosDeUso).sort(), [
      'criarRascunhoDoPan',
      'editarCabecasPlanejadas',
      'editarCelulaDoPan',
      'preencherComUsoAtual',
      'publicarCalendarioSanitario',
      'publicarLotacao',
      'publicarPan',
      'publicarPlanejamentoForrageiro',
      'publicarTratos',
      'salvarRascunhoDoCalendarioSanitario',
      'salvarRascunhoDoPlanejamentoForrageiro',
      'salvarRascunhoDosTratos',
      'salvarRecomendacaoDaLotacao',
    ]);
  },
);
