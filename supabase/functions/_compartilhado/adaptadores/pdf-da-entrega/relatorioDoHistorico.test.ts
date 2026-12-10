import assert from 'node:assert/strict';
import { calcularDesvioDeConsumo } from '@central/dominio';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { gerarPdfDoHistorico, type LinhaDeDesvioDoLote, type LinhaDoRelatorio } from './relatorioDoHistorico.ts';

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
  latitude: -15.6,
  longitude: -56.1,
  esperadoSacos: 10,
  realizadoSacos: 9,
  desvioSacos: calcularDesvioDeConsumo(10, 9),
  problemas: '',
};

const DESVIO: LinhaDeDesvioDoLote = {
  retiro: 'Sede',
  pasto: 'Pasto 01',
  lote: 'Lote 01',
  cabecas: 10,
  dias: 30,
  esperadoG: 400,
  realizadoG: 360,
  desvio: calcularDesvioDeConsumo(400, 360) ?? {
    esperadoG: 400,
    realizadoG: 360,
    fracao: -0.1,
    percentual: -10,
    texto: '-10.0%',
  },
};

async function textos(
  linhas: ReadonlyArray<LinhaDoRelatorio>,
  saida: 'auditoria' | 'desvios',
  desvios: ReadonlyArray<LinhaDeDesvioDoLote> = [],
) {
  const pdf = await gerarPdfDoHistorico({
    fazenda: 'Fazenda de Teste',
    saida,
    inicio: '2026-11-01',
    fim: '2026-11-30',
    geradoEm: GERADO_EM,
    linhas,
    desvios,
  });
  const paginas = await textosDasPaginas(pdf);
  return paginas.flat();
}

Deno.test('E16 · PDF de auditoria e de desvios do histórico', async (t) => {
  await t.step('a auditoria traz o título, o período, cada lançamento, o total e o detalhe com GPS/meta', async () => {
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
      'DETALHAMENTO DOS ABASTECIMENTOS',
      'GPS:',
      'openstreetmap.org',
      'meta 10 sc × real 9 sc',
    ]) {
      assert.ok(corrido.includes(esperado), `faltou no PDF: ${esperado}`);
    }
  });

  await t.step('os desvios trazem o lote, o esperado, o real e o desvio do consumo', async () => {
    const todos = await textos([LINHA], 'desvios', [DESVIO]);
    const corrido = todos.join(' ');
    for (const esperado of [
      'Desvios das distribuições',
      'CONSUMO ESPERADO × REAL POR LOTE',
      'Lote 01',
      '10',
      '30',
      '400',
      '360',
      '-10.0%',
      'Média da fazenda',
    ]) {
      assert.ok(corrido.includes(esperado), `faltou no PDF: ${esperado}`);
    }
  });

  await t.step('sem lançamento, a auditoria diz que não há registro no período', async () => {
    const todos = await textos([], 'auditoria');
    assert.ok(todos.join(' ').includes('Nenhum registro no período'));
  });

  await t.step('sem lote com meta, os desvios dizem que não há lote no período', async () => {
    const todos = await textos([LINHA], 'desvios');
    assert.ok(todos.join(' ').includes('Nenhum lote com meta e consumo no período'));
  });
});
