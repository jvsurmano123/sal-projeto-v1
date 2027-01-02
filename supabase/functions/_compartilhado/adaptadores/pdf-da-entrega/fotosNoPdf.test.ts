import assert from 'node:assert/strict';
import { MAXIMO_DE_BYTES_DO_RELATORIO } from '@central/aplicacao';
import {
  BYTES_DA_FOTO_NO_RELATORIO,
  FOTOS_POR_LINHA_NO_RELATORIO,
  LADO_MINIMO_DA_FOTO_NO_RELATORIO,
} from '@central/dominio';
import { textosDasPaginas } from '../../testes/textoDoPdf.ts';
import { paginasDesenhadas, type ImagemDesenhada, type PaginaDesenhada } from '../../testes/geometriaDoPdf.ts';
import {
  fontesNoBanco,
  fotoNoBanco,
  fotoNumero,
  jpegDeTeste,
  relatorioNoPdf,
  respostaDoCelular,
  VISITA_NO_BANCO,
} from '../../testes/relatorioMontadoDeTeste.ts';
import { LARGURA_DA_PAGINA, LIMITE_DO_CONTEUDO, MARGEM, TOPO } from './folhaDoPdf.ts';
import { gerarPdfDoRelatorioDaVisita } from './relatorioDaVisita.ts';

const FOTOS = 20;
const FOLGA = 0.01;
const DESCIDA_DA_LETRA = 0.25;
const TEXTO_LONGO = 'O cocho da divisa precisa de reparo antes da próxima chuva. '.repeat(12);
const DIMENSOES = [
  [1200, 900],
  [900, 1200],
  [1000, 1000],
  [1200, 500],
] as const;

function relatorioComFotos(bytes: number) {
  const ids = Array.from({ length: FOTOS }, (_, indice) => fotoNumero(indice + 1));
  const itens = ['cocho-limpo', 'espaco', 'bebedouro', 'sombra'];
  const roteiro = itens.map((itemId) => respostaDoCelular(itemId, 'problema', { observacao: TEXTO_LONGO }));
  const fotos = ids.map((id, indice) => fotoNoBanco(id, itens[indice % itens.length] ?? null));
  return relatorioNoPdf(fontesNoBanco({ visita: { ...VISITA_NO_BANCO, roteiro }, fotos }), {
    fotos: ids.map((id, indice) => {
      const [largura, altura] = DIMENSOES[Math.floor(indice / itens.length) % DIMENSOES.length] ?? DIMENSOES[0];
      return { id, jpeg: jpegDeTeste(largura, altura, bytes) };
    }),
  });
}

function sobrepostas(uma: ImagemDesenhada, outra: ImagemDesenhada): boolean {
  const naLargura = uma.x < outra.x + outra.largura - FOLGA && outra.x < uma.x + uma.largura - FOLGA;
  const naAltura = uma.y < outra.y + outra.altura - FOLGA && outra.y < uma.y + uma.altura - FOLGA;
  return naLargura && naAltura;
}

function conferirPagina({ imagens, linhas }: PaginaDesenhada): void {
  for (const imagem of imagens) {
    const { x, y, largura, altura, pixels } = imagem;
    assert.ok(x >= MARGEM - FOLGA && x + largura <= LARGURA_DA_PAGINA - MARGEM + FOLGA, 'foto fora da largura útil');
    assert.ok(y >= LIMITE_DO_CONTEUDO - FOLGA && y + altura <= TOPO + FOLGA, 'foto fora da altura útil');
    assert.ok(Math.abs(largura / altura - pixels.largura / pixels.altura) < FOLGA, 'foto esticada ou cortada');
    assert.equal(imagens.filter((outra) => sobrepostas(imagem, outra)).length, 1, 'foto em cima de foto');
    const naMesmaLinha = imagens.filter((outra) => Math.abs(outra.y + outra.altura - (y + altura)) < FOLGA);
    assert.ok(naMesmaLinha.length <= FOTOS_POR_LINHA_NO_RELATORIO, 'mais de duas fotos na linha');
    const cobertas = linhas.filter(
      (linha) => linha.y + linha.tamanho > y + FOLGA && linha.y - linha.tamanho * DESCIDA_DA_LETRA < y + altura - FOLGA,
    );
    assert.deepEqual(cobertas, [], 'texto em cima de foto');
  }
}

Deno.test('SAA-267 · 20 fotos saem até duas por linha, inteiras e sem cobrir nada', async () => {
  const paginas = await paginasDesenhadas(await gerarPdfDoRelatorioDaVisita(relatorioComFotos(64)));
  const imagens = paginas.flatMap((pagina) => pagina.imagens);

  assert.equal(new Set(imagens.map(({ nome }) => nome)).size, FOTOS);
  assert.equal(imagens.length, FOTOS);
  assert.ok(paginas.every(({ linhas }) => linhas.length > 0));
  paginas.forEach(conferirPagina);
  const emPares = imagens.filter((uma) => imagens.some((outra) => outra !== uma && outra.y === uma.y));
  assert.ok(emPares.length > 0, 'nenhuma linha com duas fotos');
});

Deno.test('SAA-267 · 20 fotos no maior tamanho aceito cabem em 10 MB sem perder pixel', async () => {
  const pdf = await gerarPdfDoRelatorioDaVisita(relatorioComFotos(BYTES_DA_FOTO_NO_RELATORIO));
  const imagens = (await paginasDesenhadas(pdf)).flatMap((pagina) => pagina.imagens);

  assert.ok(pdf.length > FOTOS * BYTES_DA_FOTO_NO_RELATORIO);
  assert.ok(pdf.length <= MAXIMO_DE_BYTES_DO_RELATORIO, `PDF com ${String(pdf.length)} bytes`);
  for (const { pixels } of imagens) {
    assert.ok(Math.max(pixels.largura, pixels.altura) >= LADO_MINIMO_DA_FOTO_NO_RELATORIO);
  }
});

Deno.test('SAA-267 · o título do que vimos fica na mesma página do primeiro item', async () => {
  const paginas = await textosDasPaginas(await gerarPdfDoRelatorioDaVisita(relatorioComFotos(64)));

  const comTitulo = paginas.find((textos) => textos.includes('O que vimos')) ?? [];
  assert.ok(comTitulo.includes('Cocho limpo e coberto'));
});
