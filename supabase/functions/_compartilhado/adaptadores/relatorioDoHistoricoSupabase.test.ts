import assert from 'node:assert/strict';
import { textosDasPaginas } from '../testes/textoDoPdf.ts';
import { gerarPdfDoHistorico } from './pdf-da-entrega/relatorioDoHistorico.ts';
import { consultaDeAutores, nomesDaConsulta } from './relatorioDoHistoricoSupabase.ts';

Deno.test('E16 · relatório sem evento nenhum', async (t) => {
  await t.step('sem autores, a consulta de usuario não é feita (nada de uuid vazio)', () => {
    assert.equal(consultaDeAutores([]), null);
    assert.deepEqual(consultaDeAutores(['a']), ['a']);
  });

  await t.step('erro na consulta de usuario derruba o cadastro em vez de sair sem nomes', () => {
    assert.equal(nomesDaConsulta(['a'], { data: null, error: { message: 'sem rede' } }), null);
    assert.deepEqual(nomesDaConsulta(null, { data: null, error: { message: 'nem consultou' } }), new Map());
    assert.deepEqual(
      nomesDaConsulta(['a'], { data: [{ id: 'a', nome: 'Ana' }], error: null }),
      new Map([['a', 'Ana']]),
    );
  });

  await t.step('o gerador com zero eventos devolve o PDF "Nenhum registro no período"', async () => {
    const pdf = await gerarPdfDoHistorico({
      fazenda: 'Fazenda de Teste',
      saida: 'auditoria',
      inicio: '2026-11-01',
      fim: '2026-11-30',
      geradoEm: new Date('2026-12-03T12:00:00Z'),
      linhas: [],
    });
    const textos = (await textosDasPaginas(pdf)).flat().join(' ');
    assert.ok(textos.includes('Nenhum registro no período'));
  });
});
