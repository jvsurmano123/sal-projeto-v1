import assert from 'node:assert/strict';
import type { RelatorioDaVisitaNaEntrega } from '@central/aplicacao';
import { VISITA_CONCLUIDA } from '@central/aplicacao/testes/relatorioDaVisitaEmMemoria.ts';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { resumoSha256 } from '../arquivoDeEntregasSupabase.ts';
import { gerarPdfDoRelatorioDaVisita } from './relatorioDaVisita.ts';

const RELATORIO: RelatorioDaVisitaNaEntrega = {
  visita: VISITA_CONCLUIDA,
  numero: 2,
  geradoEm: VISITA_CONCLUIDA.checkoutEm,
  comentario: 'Conferir o cocho da Mata 2 na próxima semana.',
};

function exigirTrechos(todos: ReadonlyArray<string>, esperados: ReadonlyArray<string>) {
  const corrido = todos.join(' ');
  const faltando = esperados.filter((esperado) => !corrido.includes(esperado));
  assert.deepEqual(faltando, [], `trechos que não estão no PDF: ${faltando.join(' | ')}`);
}

Deno.test('D-173 · T-105 · o PDF do relatório é o mesmo arquivo para o mesmo conteúdo', async () => {
  const primeiro = await gerarPdfDoRelatorioDaVisita(RELATORIO);
  const segundo = await gerarPdfDoRelatorioDaVisita({ ...RELATORIO });

  assert.equal(await resumoSha256(segundo), await resumoSha256(primeiro));
});

Deno.test('D-173 · outro comentário ou outra versão muda o arquivo', async () => {
  const base = await resumoSha256(await gerarPdfDoRelatorioDaVisita(RELATORIO));
  const outroComentario = await gerarPdfDoRelatorioDaVisita({ ...RELATORIO, comentario: 'Outro comentário.' });
  const outraVersao = await gerarPdfDoRelatorioDaVisita({ ...RELATORIO, numero: 3 });

  assert.notEqual(await resumoSha256(outroComentario), base);
  assert.notEqual(await resumoSha256(outraVersao), base);
});

Deno.test('D-175 · T-105 · o PDF traz cliente, período, consultor, versão, data e comentário', async () => {
  const paginas = await textosDasPaginas(await gerarPdfDoRelatorioDaVisita(RELATORIO));
  const todos = paginas.flat();

  exigirTrechos(todos, [
    'Agropecuária Santa Luzia · Fazenda Boa Vista',
    'Visita de 04/12/2026',
    'Consultoria: Renata Alves · Máxima Agronegócios',
    'ENTREGA DE CONSULTORIA · VERSÃO 2',
    'Visita concluída em 04/12/2026 às 15:45',
    'Conferir o cocho da Mata 2 na próxima semana.',
  ]);
  paginas.forEach((textos, indice) => {
    exigirTrechos(textos, [
      'Versão 2 · relatório da visita de 04/12/2026 por Renata Alves',
      'Gerado em 04/12/2026 às 15:45 · Central Máxima · documento confidencial do cliente',
      `Página ${String(indice + 1)} de ${String(paginas.length)}`,
    ]);
  });
});

Deno.test('T-105 · o PDF traz o texto do relatório e o resumo do roteiro', async () => {
  const todos = (await textosDasPaginas(await gerarPdfDoRelatorioDaVisita(RELATORIO))).flat();

  exigirTrechos(todos, [
    'Visita mensal de dezembro',
    'Cocho da Mata 2 com sobra. Reduzir o mineral do lote B-01.',
    'Rever a cerca do Veredão.',
    'Roteiro: 4 itens · 1 ok · 1 em atenção · 1 com problema · 1 sem resposta',
    'Cercas',
    'Problema',
    'Cerca caída no Veredão',
  ]);
});
