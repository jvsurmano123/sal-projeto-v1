import assert from 'node:assert/strict';
import type { ConteudoDaEntrega, PastoNaEntrega, RelatorioDaEntrega } from '@central/aplicacao';
import {
  LOTACAO_DE_EXEMPLO,
  PAN_DE_EXEMPLO,
  PLANEJAMENTO_DE_EXEMPLO,
  VERSAO_DA_LOTACAO_PUBLICADA,
} from '@central/aplicacao/testes/entregaExemplo.ts';
import { instanteDeTeste } from '@central/dominio/testes';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { gerarPdfDaEntrega } from './geradorDoPdfDaEntrega.ts';

const GERADO_EM = instanteDeTeste('2026-12-01T18:32:00Z');

function relatorioCom(conteudo: ConteudoDaEntrega, comentario: string | null = null): RelatorioDaEntrega {
  return { versao: { ...VERSAO_DA_LOTACAO_PUBLICADA, conteudo }, geradoEm: GERADO_EM, comentario };
}

async function textosDe(conteudo: ConteudoDaEntrega, comentario: string | null = null) {
  const paginas = await textosDasPaginas(await gerarPdfDaEntrega(relatorioCom(conteudo, comentario)));
  return { paginas, todos: paginas.flat() };
}

function exigirTrechos(todos: ReadonlyArray<string>, esperados: ReadonlyArray<string>) {
  const corrido = todos.join(' ');
  const faltando = esperados.filter((esperado) => !corrido.includes(esperado));
  assert.deepEqual(faltando, [], `trechos que não estão no PDF: ${faltando.join(' | ')}`);
}

function exigirTextos(todos: ReadonlyArray<string>, esperados: ReadonlyArray<string>) {
  const faltando = esperados.filter((esperado) => !todos.includes(esperado));
  assert.deepEqual(faltando, [], `textos que não estão no PDF: ${faltando.join(' | ')}`);
}

Deno.test('D-724 · T-293 · os números do PDF da lotação são os da versão publicada', async (t) => {
  const { paginas, todos } = await textosDe(LOTACAO_DE_EXEMPLO);

  await t.step('cada pasto traz a área, as cabeças, o peso, a carga, o suporte e a faixa gravados', () => {
    exigirTextos(todos, ['Mata 2 · Sede', '96', '300', '373', '1.164', '933', 'Acima 125%']);
    exigirTextos(todos, ['140', '210', '420', '630', '600', 'Atenção', '105%', '190', 'Vazio', '85', 'Vedado']);
    exigirTrechos(todos, ['Bebedouro 2 · Barreiro', 'Veredão · Barreiro', 'Reserva · Barreiro']);
  });

  await t.step('a linha da fazenda traz o total publicado e a faixa com palavra (D-912)', () => {
    exigirTextos(todos, ['2.096', '4.210', '747', '801', 'Dentro', '93%']);
    exigirTrechos(todos, ['Fazenda · 4 pastos']);
  });

  await t.step('as recomendações publicadas vão no PDF (D-099)', () => {
    exigirTrechos(todos, [
      'Tirar 60 garrotes para o Veredão até 15/12.',
      'Vedado para a seca.',
      'A fazenda está dentro do suporte nas águas. Aliviar a Mata 2 até 15/12.',
    ]);
  });

  await t.step('o PDF tem a capa e a página da lotação', () => {
    assert.equal(paginas.length, 2);
    exigirTextos(paginas[0] ?? [], ['ENTREGA DE CONSULTORIA · VERSÃO 2', 'Lotação · carga × suporte']);
  });
});

Deno.test('D-859 · D-175 · capa com cliente, fazenda e consultor; rodapé em todas as páginas', async (t) => {
  const { paginas } = await textosDe(LOTACAO_DE_EXEMPLO, 'Conferir a Mata 2 na visita.');

  await t.step('a capa traz o cliente, a fazenda, quem publicou e o comentário da entrega', () => {
    exigirTextos(paginas[0] ?? [], [
      'Agropecuária Santa Luzia · Fazenda Boa Vista',
      'Consultoria: Renata Alves · Máxima Agronegócios',
      'Conferir a Mata 2 na visita.',
    ]);
  });

  await t.step('cada página traz a versão, a publicação, a geração no fuso da fazenda e página N de M', () => {
    paginas.forEach((textos, indice) => {
      exigirTextos(textos, [
        'Versão 2 · publicada em 01/12/2026 por Renata Alves',
        'Gerado em 01/12/2026 às 14:32 · Central Máxima · documento confidencial do cliente',
        `Página ${String(indice + 1)} de ${String(paginas.length)}`,
      ]);
    });
  });
});

Deno.test('D-724 · T-293 · os números do PDF do planejamento forrageiro são os da versão publicada', async () => {
  const { todos } = await textosDe(PLANEJAMENTO_DE_EXEMPLO);

  exigirTextos(todos, ['Águas · nov a mar', '6.296 t', '6.166 t', '+130 t', 'Sobra capim']);
  exigirTextos(todos, ['Seca · abr a out', '6.039 t', '8.708 t', '−2.669 t', 'Falta capim']);
  exigirTextos(todos, ['8.088 t de silagem ·', '202 ha']);
  exigirTextos(todos, ['B-01 · Bois', 'Boi', '551 kg', 'V-02 · Vacas com cria', 'sem curva', 'peso de hoje']);
});

Deno.test('D-922 · D-921 · o PDF do PAN mostra o custo em R$ e avisa "sem preço" e "sem peso do saco"', async () => {
  const { todos } = await textosDe(PAN_DE_EXEMPLO);

  exigirTextos(todos, ['Mineral M · saco 25 kg', '9.031,0', '366', '2,80', 'R$ 25.286,80']);
  exigirTextos(todos, ['Proteinado P · sem peso do saco', '53.500,0', 'sem peso do', 'saco', 'sem preço']);
  exigirTextos(todos, ['Total do ano', '62.531,0', 'Custo por cabeça no ano: sem preço']);
  exigirTextos(todos, ['Garrote', '250', 'jan a fev · Mineral M · 100 g; jun · Proteinado P · 1.000 g']);
  exigirTextos(todos, ['Bezerro ao pé', '150', 'jan · sem suplementação']);
});

Deno.test('T-293 · lotação com muitos pastos continua nas páginas seguintes, com cabeçalho e rodapé', async () => {
  const [modelo] = LOTACAO_DE_EXEMPLO.pastos;
  assert.ok(modelo !== undefined);
  const pastos: PastoNaEntrega[] = Array.from({ length: 60 }, (_, indice) => ({
    ...modelo,
    nome: `Pasto ${String(indice + 1)}`,
  }));

  const { paginas } = await textosDe({ ...LOTACAO_DE_EXEMPLO, pastos });

  const paginaDoUltimo = paginas.findIndex((textos) => textos.includes('Pasto 60 · Sede'));
  assert.ok(paginaDoUltimo > 1);
  exigirTextos(paginas[paginaDoUltimo] ?? [], [
    'Fazenda Boa Vista · Lotação · carga × suporte · Águas · referência 01/12/2026',
    'Pasto · retiro',
  ]);
  exigirTextos(paginas.at(-1) ?? [], [`Página ${String(paginas.length)} de ${String(paginas.length)}`]);
  exigirTextos(paginas.flat(), ['Pasto 1 · Sede']);
});

Deno.test('T-293 · texto digitado com caractere fora da fonte não quebra a geração do PDF', async () => {
  const { todos } = await textosDe({ ...LOTACAO_DE_EXEMPLO, recomendacaoGeral: 'Rever cerca 🐄 da Mata 2 → já' });

  assert.ok(todos.some((texto) => texto.includes('Rever cerca ? da Mata 2 ? já')));
});
