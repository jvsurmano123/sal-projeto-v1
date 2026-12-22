import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';

const PASTA_DAS_CAPTURAS = join(process.cwd(), 'test-results', 'capturas');
const COMPUTADOR = { width: 1440, height: 900 };
const CELULAR = { width: 360, height: 740 };

export function arquivoDaCaptura(nome: string): string {
  return join(PASTA_DAS_CAPTURAS, nome);
}

async function sobraLateral(pagina: Page): Promise<number> {
  return pagina.evaluate(() => {
    const caixas = [document.documentElement, document.body, ...document.querySelectorAll('main')];
    return Math.max(...caixas.map((caixa) => caixa.scrollWidth - caixa.clientWidth));
  });
}

async function guardar(pagina: Page, nome: string): Promise<void> {
  await pagina.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  await pagina.screenshot({ path: arquivoDaCaptura(`${nome}.png`), fullPage: true, animations: 'disabled' });
  expect.soft(await sobraLateral(pagina), `${nome} não rola para o lado`).toBeLessThanOrEqual(0);
}

export async function capturarNoCampo(pagina: Page, nome: string): Promise<void> {
  await guardar(pagina, `${nome}-360-claro`);
  await pagina.evaluate(() => {
    document.documentElement.classList.add('dark');
  });
  await guardar(pagina, `${nome}-360-escuro`);
  await pagina.evaluate(() => {
    document.documentElement.classList.remove('dark');
  });
}

export async function capturarNoComputador(pagina: Page, nome: string): Promise<void> {
  await pagina.setViewportSize(CELULAR);
  await guardar(pagina, `${nome}-360`);
  await pagina.setViewportSize(COMPUTADOR);
  await guardar(pagina, `${nome}-1440`);
}
