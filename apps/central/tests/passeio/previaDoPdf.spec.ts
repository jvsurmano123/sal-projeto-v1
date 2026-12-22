import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, expect, test, type Browser, type Page } from '@playwright/test';
import { arquivoDaCaptura } from './capturasDaVisita.ts';

const ENDERECO = 'http://previa.test/';
const PDF_VERMELHO = [
  '%PDF-1.4',
  '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
  '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
  '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 400]/Contents 4 0 R>>endobj',
  '4 0 obj<</Length 30>>stream',
  '1 0 0 rg 0 0 400 400 re f      ',
  'endstream endobj',
  'trailer<</Root 1 0 R>>',
  '%%EOF',
].join('\n');
const PONTOS_DA_PAGINA = 10_000;
const ESPERA = 20_000;

function politicaDoSite(): string {
  const site = readFileSync(join(process.cwd(), 'vercel.json'), 'utf8');
  const politica = /"Content-Security-Policy",\s*"value": "([^"]+)"/.exec(site)?.[1];
  if (politica === undefined) throw new Error('o site ficou sem política de segurança');
  return politica;
}

async function abrirPagina(navegador: Browser, politica: string | null): Promise<Page> {
  const pagina = await navegador.newPage({ viewport: { width: 900, height: 700 } });
  const headers = politica === null ? {} : { 'Content-Security-Policy': politica };
  await pagina.route(ENDERECO, (rota) =>
    rota.fulfill({ contentType: 'text/html', headers, body: '<!doctype html><title>Prévia</title><main></main>' }),
  );
  await pagina.goto(ENDERECO);
  await pagina.evaluate((texto) => {
    const endereco = URL.createObjectURL(new Blob([texto], { type: 'application/pdf' }));
    const quadro = document.createElement('iframe');
    quadro.width = '800';
    quadro.height = '500';
    quadro.src = endereco;
    const link = document.createElement('a');
    link.href = endereco;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = 'Abrir em outra aba';
    document.querySelector('main')?.append(quadro, link);
  }, PDF_VERMELHO);
  return pagina;
}

async function pontosVermelhos(leitora: Page, vista: Page): Promise<number> {
  const imagem = (await vista.screenshot()).toString('base64');
  return leitora.evaluate(async (conteudo) => {
    const foto = new Image();
    foto.src = `data:image/png;base64,${conteudo}`;
    await foto.decode();
    const quadro = new OffscreenCanvas(foto.width, foto.height);
    const pincel = quadro.getContext('2d');
    if (pincel === null) return 0;
    pincel.drawImage(foto, 0, 0);
    const cores = pincel.getImageData(0, 0, foto.width, foto.height).data;
    let vermelhos = 0;
    for (let i = 0; i < cores.length; i += 4)
      if ((cores[i] ?? 0) > 200 && (cores[i + 1] ?? 255) < 60 && (cores[i + 2] ?? 255) < 60) vermelhos += 1;
    return vermelhos;
  }, imagem);
}

test.describe('SAA-267 · a prévia do PDF aparece com a política de segurança do site', () => {
  for (const [nome, politica] of [
    ['sem política', null],
    ['com a política do site', politicaDoSite()],
  ] as const)
    test(`${nome}, na janela e em outra aba`, async () => {
      const navegador = await chromium.launch({ channel: 'chromium' });
      const leitora = await navegador.newPage();
      const pagina = await abrirPagina(navegador, politica);
      await expect
        .poll(() => pontosVermelhos(leitora, pagina), { timeout: ESPERA, message: 'o PDF aparece na janela' })
        .toBeGreaterThan(PONTOS_DA_PAGINA);
      await pagina.screenshot({ path: arquivoDaCaptura(`previa-do-pdf-${politica === null ? 'livre' : 'site'}.png`) });
      const [aba] = await Promise.all([
        pagina.context().waitForEvent('page'),
        pagina.getByRole('link', { name: 'Abrir em outra aba' }).click(),
      ]);
      await expect
        .poll(() => pontosVermelhos(leitora, aba), { timeout: ESPERA, message: 'o PDF aparece em outra aba' })
        .toBeGreaterThan(PONTOS_DA_PAGINA);
      await navegador.close();
    });
});
