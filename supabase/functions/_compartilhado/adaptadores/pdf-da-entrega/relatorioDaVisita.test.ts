import assert from 'node:assert/strict';
import {
  acaoNoBanco,
  fontesNoBanco,
  relatorioNoPdf,
  respostaDoCelular,
  VISITA_NO_BANCO,
} from '../../testes/relatorioMontadoDeTeste.ts';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { resumoSha256 } from '../arquivoDeEntregasSupabase.ts';
import { gerarPdfDoRelatorioDaVisita } from './relatorioDaVisita.ts';

const RELATORIO = relatorioNoPdf(fontesNoBanco(), { comentario: 'Conferir o cocho da Mata 2 na próxima semana.' });

function exigirTrechos(todos: ReadonlyArray<string>, esperados: ReadonlyArray<string>) {
  const corrido = todos.join(' ');
  const faltando = esperados.filter((esperado) => !corrido.includes(esperado));
  assert.deepEqual(faltando, [], `trechos que não estão no PDF: ${faltando.join(' | ')}`);
}

async function textosDo(relatorio: typeof RELATORIO) {
  return (await textosDasPaginas(await gerarPdfDoRelatorioDaVisita(relatorio))).flat();
}

Deno.test('D-173 · T-105 · o PDF do relatório é o mesmo arquivo para o mesmo conteúdo', async () => {
  const primeiro = await gerarPdfDoRelatorioDaVisita(RELATORIO);
  const segundo = await gerarPdfDoRelatorioDaVisita({ ...RELATORIO });

  assert.equal(await resumoSha256(segundo), await resumoSha256(primeiro));
});

Deno.test('D-175 · T-105 · o PDF traz cliente, período, consultor, versão, data e comentário', async () => {
  const paginas = await textosDasPaginas(await gerarPdfDoRelatorioDaVisita(RELATORIO));

  exigirTrechos(paginas.flat(), [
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
      'Gerado em 05/12/2026 às 09:00 · Central Máxima · documento confidencial do cliente',
      `Página ${String(indice + 1)} de ${String(paginas.length)}`,
    ]);
  });
});

Deno.test('SAA-267 · o PDF tem o resumo, o que vimos, o que combinamos e o que mudou, nesta ordem', async () => {
  const fontes = fontesNoBanco({
    ultimaEntregue: {
      visitaId: '0190f3a2-7c4e-7a10-9b1d-00000000b000',
      dia: '2026-11-04',
      encerradaEm: '2026-11-04T19:45:00Z',
      entregueEm: '2026-11-05T12:00:00Z',
      versao: 1,
    },
    acoes: [
      acaoNoBanco('desta-visita', { titulo: 'Trocar a boia' }),
      acaoNoBanco('antiga', {
        titulo: 'Limpar o bebedouro',
        prazo: '2026-11-20',
        origem: 'avulsa',
        origemId: null,
        criadaEm: '2026-11-04T13:00:00Z',
      }),
    ],
  });
  const corrido = (await textosDo(relatorioNoPdf(fontes))).join(' ');
  const ordem = [
    'Resumo para o cliente',
    'Cocho da Mata 2 com sobra.',
    'Rever a cerca do Veredão.',
    'O que vimos',
    'Cocho limpo e coberto',
    'Problema',
    'Sobra no cocho da Mata 2',
    'Espaço de cocho',
    'Atenção',
    '25 cm',
    'O que combinamos',
    'Trocar a boia',
    '30/12/2026',
    'Desde a última visita',
    'Limpar o bebedouro',
    '20/11/2026',
  ];
  const posicoes = ordem.map((trecho, indice) =>
    corrido.indexOf(trecho, indice === 0 ? 0 : corrido.indexOf(ordem[0] ?? '')),
  );
  assert.ok(
    !posicoes.includes(-1),
    `falta no PDF: ${ordem.filter((_, indice) => posicoes[indice] === -1).join(' | ')}`,
  );
  const titulos = [0, 3, 10, 13].map((indice) => posicoes[indice]);
  assert.deepEqual(
    titulos,
    titulos.toSorted((um = 0, outro = 0) => um - outro),
  );
});

Deno.test('SAA-267 · os itens ok sem observação ficam juntos em uma linha', async () => {
  const textos = await textosDo(RELATORIO);

  assert.deepEqual(
    textos.filter((texto) => /Bebedouro|Sombra/.test(texto)),
    ['Sem problema: Bebedouro limpo · Sombra para o lote'],
  );
});

Deno.test('SAA-267 · as três formas antigas de visita saem no PDF novo', async (t) => {
  const comRoteiro = (roteiro: ReadonlyArray<object>) =>
    textosDo(relatorioNoPdf(fontesNoBanco({ visita: { ...VISITA_NO_BANCO, roteiro_versao_id: null, roteiro } })));

  await t.step('os 8 itens escritos no computador', async () => {
    const itens = ['Aguadas', 'Cercas', 'Cochos', 'Curral', 'Estoque', 'Lotes', 'Pastos', 'Sal'];
    const roteiro = itens.map((item) => ({ item, resposta: 'atencao', observacao: `Nota de ${item}` }));
    exigirTrechos(
      await comRoteiro(roteiro),
      itens.flatMap((item) => [item, `Nota de ${item}`]),
    );
  });

  await t.step('as respostas do celular sem medida', async () => {
    exigirTrechos(await comRoteiro([respostaDoCelular('cocho-limpo', 'atencao')]), [
      'Cocho limpo e coberto',
      'Atenção',
    ]);
  });

  await t.step('o mesmo item respondido duas vezes sai uma vez, com a última resposta', async () => {
    const roteiro = [
      respostaDoCelular('cocho-limpo', 'ok'),
      respostaDoCelular('cocho-limpo', 'problema', { em: '2026-12-04T14:00:00.000Z' }),
    ];
    const textos = await comRoteiro(roteiro);
    assert.equal(textos.filter((texto) => texto.includes('Cocho limpo e coberto')).length, 1);
    exigirTrechos(textos, ['Problema']);
  });
});

Deno.test('SAA-267 · visita vazia sai com as frases de vazio, sem quebrar', async () => {
  const visita = { ...VISITA_NO_BANCO, roteiro: [], relatorio: '' };

  exigirTrechos(await textosDo(relatorioNoPdf(fontesNoBanco({ visita, acoes: [] }))), [
    'O resumo ainda não foi escrito.',
    'Nenhum item respondido no roteiro.',
    'Nenhuma ação combinada nesta visita.',
    'Esta é a primeira visita. Nada combinado antes.',
  ]);
});

Deno.test('SAA-267 · um endereço longo é partido e não sai da página', async () => {
  const endereco = `https://exemplo.com/${'a'.repeat(300)}`;
  const visita = { ...VISITA_NO_BANCO, relatorio: endereco };
  const textos = await textosDo(relatorioNoPdf(fontesNoBanco({ visita })));

  assert.ok(!textos.includes(endereco));
  assert.ok(textos.join('').includes(endereco));
});

Deno.test('SAA-267 · com visita anterior sem entrega o PDF não diz que é a primeira', async () => {
  const anterior = { visitaId: '0190f3a2-7c4e-7a10-9b1d-00000000b000', encerradaEm: '2026-11-04T19:45:00Z' };
  const cumprida = acaoNoBanco('antiga', {
    titulo: 'Consertar a cerca',
    situacao: 'validada',
    origem: 'avulsa',
    origemId: null,
    validadaEm: '2026-11-20T13:30:00Z',
    criadaEm: '2026-11-04T13:00:00Z',
  });
  const textos = await textosDo(relatorioNoPdf(fontesNoBanco({ anterior, acoes: [cumprida] })));

  exigirTrechos(textos, ['Consertar a cerca', 'Cumprida']);
  assert.ok(!textos.join(' ').includes('Esta é a primeira visita'));
});
