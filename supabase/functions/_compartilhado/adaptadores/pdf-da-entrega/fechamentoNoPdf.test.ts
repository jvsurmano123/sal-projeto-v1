import assert from 'node:assert/strict';
import type { FechamentoNaEntrega, RelatorioDaEntrega } from '@central/aplicacao';
import { VERSAO_DA_LOTACAO_PUBLICADA } from '@central/aplicacao/testes/entregaExemplo.ts';
import { instanteDeTeste } from '@central/dominio/testes';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { gerarPdfDaEntrega } from './geradorDoPdfDaEntrega.ts';

const GERADO_EM = instanteDeTeste('2026-12-10T18:00:00Z');

const FECHAMENTO: FechamentoNaEntrega = {
  tipo: 'fechamento_consumo',
  ano: 2026,
  mes: 11,
  completo: 'nao',
  origemDoCustoDoTotal: 'estimado',
  distribuidoKg: 9031,
  situacaoDoTotal: 'warning',
  categorias: [
    {
      nome: 'Vaca com cria',
      suplemento: 'Mineral M',
      cabecas: 250,
      alvoGramas: 100,
      realGramas: 130,
      toleranciaPct: 20,
      situacao: 'danger',
      custoRealCabDia: 0.36,
      custoPlanejadoCabDia: 0.28,
      origemDoCusto: 'estimado',
    },
    {
      nome: 'Garrote',
      suplemento: 'Proteinado P',
      cabecas: 120,
      alvoGramas: 0,
      realGramas: 0,
      toleranciaPct: 20,
      situacao: 'ok',
      custoRealCabDia: 0,
      custoPlanejadoCabDia: 0,
      origemDoCusto: 'sem_base',
    },
  ],
  comentario: 'Ajustar o mineral na próxima versão do PAN.',
};

function relatorio(): RelatorioDaEntrega {
  return {
    versao: { ...VERSAO_DA_LOTACAO_PUBLICADA, conteudo: FECHAMENTO },
    geradoEm: GERADO_EM,
    comentario: null,
  };
}

Deno.test('D-086 · T-221 · o PDF da entrega desenha o fechamento de consumo', async (t) => {
  const pdf = await gerarPdfDaEntrega(relatorio());

  await t.step('o PDF é gerado com a assinatura e conteúdo acima de 1.000 bytes', () => {
    assert.ok(pdf.byteLength > 1000, `PDF com ${String(pdf.byteLength)} bytes`);
    assert.equal(new TextDecoder().decode(pdf.slice(0, 4)), '%PDF');
  });

  await t.step('o título e o resumo do mês aparecem na capa e na página do fechamento', async () => {
    const paginas = await textosDasPaginas(pdf);
    const capa = (paginas[0] ?? []).join(' ');
    assert.ok(capa.includes('Fechamento de consumo') && capa.includes('nov/2026'), `capa sem o título: ${capa}`);
    const todos = paginas.flat();
    for (const esperado of [
      'Fechamento de consumo · nov/2026',
      '9.031 kg distribuídos no mês',
      'situação do total: Atenção',
      'custo estimado',
      'incompleto',
    ]) {
      assert.ok(todos.join(' ').includes(esperado), `faltou no PDF: ${esperado}`);
    }
  });

  await t.step('a tabela traz o cabeçalho, a categoria, a variação e o custo marcado pela origem', async () => {
    const todos = (await textosDasPaginas(pdf)).flat();
    const corrido = todos.join(' ');
    for (const esperado of ['Categoria', 'Suplemento', 'Cab', 'Alvo g', 'Real g', 'Var.', 'Toler.', 'R$ cab/dia']) {
      assert.ok(corrido.includes(esperado), `faltou no PDF: ${esperado}`);
    }
    for (const esperado of ['Vaca com cria', 'Mineral M', '250', '100', '130', '+30%', '±20%', 'R$ 0,36']) {
      assert.ok(corrido.includes(esperado), `faltou no PDF: ${esperado}`);
    }
    for (const esperado of ['Garrote', 'Proteinado P', '120', 'sem base', 'Na meta']) {
      assert.ok(corrido.includes(esperado), `faltou no PDF: ${esperado}`);
    }
  });

  await t.step('o comentário do fechamento vai no rodapé da página', async () => {
    const todos = (await textosDasPaginas(pdf)).flat();
    assert.ok(todos.join(' ').includes('Ajustar o mineral na próxima versão do PAN.'));
  });
});
