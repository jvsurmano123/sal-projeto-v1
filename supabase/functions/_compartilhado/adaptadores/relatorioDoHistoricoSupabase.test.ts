import assert from 'node:assert/strict';
import { textosDasPaginas } from '../testes/textoDoPdf.ts';
import { gerarPdfDoHistorico } from './pdf-da-entrega/relatorioDoHistorico.ts';
import { consultaDeAutores } from './relatorioDoHistoricoSupabase.ts';

Deno.test('E16 · relatório sem evento nenhum', async (t) => {
  await t.step('sem autores, a consulta de usuario não é feita (nada de uuid vazio)', () => {
    assert.equal(consultaDeAutores([]), null);
    assert.deepEqual(consultaDeAutores(['a']), ['a']);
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
