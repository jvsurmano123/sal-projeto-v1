import assert from 'node:assert/strict';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { gerarPdfDoHistorico, type LinhaDoRelatorio } from './relatorioDoHistorico.ts';

const GERADO_EM = new Date('2026-12-03T12:00:00Z');

const LINHA: LinhaDoRelatorio = {
  dia: '28/11',
  retiro: 'Sede',
  pasto: 'Pasto 01',
  sacos: 10,
  cocho: 'Boa',
  sobra: 'Sem sobra',
  autor: 'Joaquim',
  envio: 'Enviado',
  desvio: '',
};

async function textos(linhas: ReadonlyArray<LinhaDoRelatorio>, saida: 'auditoria' | 'desvios') {
  const pdf = await gerarPdfDoHistorico({
    fazenda: 'Fazenda de Teste',
    saida,
    inicio: '2026-11-01',
    fim: '2026-11-30',
    geradoEm: GERADO_EM,
    linhas,
  });
  const paginas = await textosDasPaginas(pdf);
  return paginas.flat();
}

Deno.test('E16 · PDF de auditoria e de desvios do histórico', async (t) => {
  await t.step('a auditoria traz o título, o período e cada lançamento com o total', async () => {
    const todos = await textos(
      [LINHA, { ...LINHA, dia: '29/11', pasto: 'Pasto 07', sacos: 5, autor: 'Valdir' }],
      'auditoria',
    );
    const corrido = todos.join(' ');
    for (const esperado of [
      'Auditoria das distribuições',
      'FAZENDA DE TESTE',
      '2026-11-01 A 2026-11-30',
      '28/11',
      'Pasto 01',
      '10',
      'Joaquim',
      'Total',
      '2 lançamentos',
    ]) {
      assert.ok(corrido.includes(esperado), `faltou no PDF: ${esperado}`);
    }
  });

  await t.step('os desvios só trazem quem tem desvio escrito', async () => {
    const comDesvio: LinhaDoRelatorio = { ...LINHA, cocho: 'Ruim', desvio: 'Qualidade do cocho ruim' };
    const todos = await textos([LINHA, comDesvio], 'desvios');
    const corrido = todos.join(' ');
    assert.ok(corrido.includes('Desvios das distribuições'));
    assert.ok(corrido.includes('Qualidade do cocho ruim'));
    assert.equal(corrido.split('Pasto 01').length - 1, 1);
  });

  await t.step('sem lançamento, o PDF diz que não há registro no período', async () => {
    const todos = await textos([], 'auditoria');
    assert.ok(todos.join(' ').includes('Nenhum registro no período'));
  });
});
