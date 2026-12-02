import assert from 'node:assert/strict';
import { comporServidor } from './composicao.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

Deno.test('ADR 0010 · ENG-214 · a composição do servidor entrega as dependências do manipulador', async (t) => {
  const dependencias = comporServidor({
    urlDoSupabase: 'http://127.0.0.1:54321',
    chaveAnonima: 'chave-anon-de-teste',
    chaveDeServico: 'chave-de-servico-de-teste',
  });

  await t.step('D-740 · a sessão e o segundo fator são conferidos pelos adaptadores do Supabase', () => {
    assert.equal(typeof dependencias.verificarSessao, 'function');
    assert.equal(typeof dependencias.exigeSegundoFator, 'function');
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
