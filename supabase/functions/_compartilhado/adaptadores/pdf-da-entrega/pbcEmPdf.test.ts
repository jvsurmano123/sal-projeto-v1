import assert from 'node:assert/strict';
import type { ConteudoDoPbcEmPdf } from '../../pbc.ts';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { gerarPdfDoPbc } from './pbcEmPdf.ts';

const CONTEUDO: ConteudoDoPbcEmPdf = {
  fazenda: 'Fazenda Serra Dourada',
  cliente: 'Agropecuária de Teste',
  consultora: 'Consultora de Teste',
  periodo: '10/09/2026 – 10/12/2026',
  geradoEm: new Date('2026-12-10T12:00:00Z'),
  indiceDeExecucao: { valor: 78, palavra: 'Atenção', composicao: 'cocho 90% · ações 66%' },
  antesEDepois: {
    linhaDeBase: '10/03/2026 a 09/06/2026',
    itens: [{ rotulo: 'GMD', antes: '0,42', agora: '0,55', unidade: 'kg/dia', variacao: '▲ +31%' }],
  },
  blocos: [
    {
      titulo: '1 · Área e pastagem',
      numeros: [{ rotulo: 'Lotação', valor: '0,94', unidade: 'UA/ha', detalhe: '≈ 3 de 11 lotes sem pesagem' }],
    },
  ],
  notas: [
    {
      texto: 'Lotação voltou para a meta.',
      autor: 'Consultora de Teste',
      criadaEm: '2026-12-01T10:00:00Z',
      visibilidade: 'publica',
    },
  ],
  visoesInternas: [{ rotulo: 'Alertas internos abertos', valor: '2 críticos' }],
};

async function corrido(conteudo: ConteudoDoPbcEmPdf): Promise<string> {
  return (await textosDasPaginas(await gerarPdfDoPbc(conteudo))).flat().join(' ');
}

Deno.test('D-160 · D-162 · PDF do PBC gerado no servidor', async (t) => {
  await t.step('traz a fazenda, os blocos, o antes × depois, as notas e as visões internas que recebeu', async () => {
    const texto = await corrido(CONTEUDO);
    for (const esperado of [
      'Painel de bordo do cliente',
      'Consultora: Consultora de Teste',
      'ÍNDICE DE EXECUÇÃO',
      'ANTES × DEPOIS · LINHA DE BASE 10/03/2026 A 09/06/2026',
      'GMD',
      '+31%',
      'Lotação',
      '0,94',
      'Lotação voltou para a meta.',
      'VISÕES INTERNAS',
      '2 críticos',
    ]) {
      assert.ok(texto.includes(esperado), `faltou no PDF: ${esperado}`);
    }
  });

  await t.step(
    'na visão do cliente não há índice nem visões internas, e sem base o antes × depois diz isso',
    async () => {
      const texto = await corrido({
        ...CONTEUDO,
        indiceDeExecucao: null,
        visoesInternas: [],
        antesEDepois: { linhaDeBase: 'sem linha de base registrada', itens: [] },
      });
      assert.ok(!texto.includes('ÍNDICE DE EXECUÇÃO'));
      assert.ok(!texto.includes('VISÕES INTERNAS'));
      assert.ok(texto.includes('Sem base para comparar'));
    },
  );
});
