import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { FAZENDA_ID, entrarNoCampo, esperarTudoEnviado, faixaDoCampo } from './apoio';
import { BASE_DO_CAMPO, PREVIA } from './apoioDoDiaDeCampo';

const SUPLEMENTADOR = 'suplementador@serradourada.test';
const CALHA_DO_COCHO = 'a[href*="?lote="]';
const SUPLEMENTO_COM_SALDO = /Sal mineral/;
const UM_GUARDADO = /Sem sinal · 1 no aparelho/;
const UM_SEM_ENVIAR = /1 no aparelho|1 lançamento esperando envio|Enviando 1 de 1/;
const SERVIDOR = '**/{auth,rest,functions}/v1/**';
const PRAZO_PARA_ABRIR = 120_000;

async function prepararAparelho(page: Page): Promise<void> {
  await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
  await entrarNoCampo(page, SUPLEMENTADOR);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'O que vai lançar?' })).toBeVisible({ timeout: PRAZO_PARA_ABRIR });
}

async function verPronto(page: Page): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/pronto`);
  await expect(page.getByText('Pronto: pode lançar sem sinal')).toBeVisible({
    timeout: PRAZO_PARA_ABRIR,
  });
}

async function escolherRetiro(page: Page): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/distribuicao`);
  await page.getByRole('button', { name: /Retiro do Brejão/ }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.locator(CALHA_DO_COCHO).first().waitFor();
}

async function guardarUmLancamento(page: Page, context: BrowserContext): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/distribuicao`);
  const cocho = page.locator(CALHA_DO_COCHO).filter({ hasText: SUPLEMENTO_COM_SALDO }).first();
  await cocho.waitFor();
  await context.setOffline(true);
  await cocho.click();
  await page.locator('#sacos-do-cocho').fill('1');
  await page.getByRole('button', { name: /^Salvar/ }).click();
  await expect(faixaDoCampo(page, UM_GUARDADO)).toBeVisible();
}

async function abrirPeloIcone(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${PREVIA}/`);
  await expect(page).toHaveURL(new RegExp(`/campo/${FAZENDA_ID}$`), { timeout: PRAZO_PARA_ABRIR });
  await expect(page.getByRole('heading', { name: 'O que vai lançar?' })).toBeVisible();
  return page;
}

test.describe('SAA-263 · o aparelho pronto abre pelo ícone sem internet', () => {
  test('fechar e abrir o endereço do ícone sem rede chega ao campo com o lançamento guardado', async ({
    page: primeira,
    context,
  }) => {
    await context.addInitScript(() => {
      navigator.storage.persisted = () => Promise.resolve(true);
    });
    await prepararAparelho(primeira);
    await escolherRetiro(primeira);
    await verPronto(primeira);
    await guardarUmLancamento(primeira, context);
    await primeira.close();

    const reaberta = await abrirPeloIcone(context);
    await expect(faixaDoCampo(reaberta, UM_GUARDADO)).toBeVisible();
    await reaberta.close();

    await context.route(SERVIDOR, (rota) => rota.abort('addressunreachable'));
    await context.setOffline(false);
    const semRota = await abrirPeloIcone(context);
    await expect(faixaDoCampo(semRota, UM_SEM_ENVIAR)).toBeVisible();

    await context.unroute(SERVIDOR);
    await esperarTudoEnviado(semRota);
  });
});
