import assert from 'node:assert/strict';
import { esquemaDeConsultarDados } from '@central/contratos';
import { enderecoDaConsulta } from './bancoDoAgente.ts';

Deno.test('ADR 0011 · consultar_dados monta a consulta do PostgREST', () => {
  const pedido = esquemaDeConsultarDados.parse({
    tabela: 'lote',
    colunas: 'id, nome, fazenda(nome)',
    filtros: [
      { coluna: 'fazenda_id', operador: 'eq', valor: '0190f3a2-7c4e-7a10-9b1d-0000000000fa' },
      { coluna: 'situacao', operador: 'in', valor: ['ativo', 'vendido'] },
      { coluna: 'encerrado_em', operador: 'is', valor: null },
    ],
    ordem: { coluna: 'nome', crescente: false },
    limite: 20,
  });
  const endereco = new URL(enderecoDaConsulta('http://kong:8000/', pedido));
  assert.equal(endereco.pathname, '/rest/v1/lote');
  assert.equal(endereco.searchParams.get('select'), 'id,nome,fazenda(nome)');
  assert.equal(endereco.searchParams.get('fazenda_id'), 'eq.0190f3a2-7c4e-7a10-9b1d-0000000000fa');
  assert.equal(endereco.searchParams.get('situacao'), 'in.("ativo","vendido")');
  assert.equal(endereco.searchParams.get('encerrado_em'), 'is.null');
  assert.equal(endereco.searchParams.get('order'), 'nome.desc');
  assert.equal(endereco.searchParams.get('limit'), '20');
  assert.equal(endereco.searchParams.get('offset'), '0');
});
