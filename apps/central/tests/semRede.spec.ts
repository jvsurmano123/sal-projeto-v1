import { expect, test } from '@playwright/test';
import { PORTA_DA_PREVIA } from '../vite.config';

const enderecoDaPrevia = `http://localhost:${String(PORTA_DA_PREVIA)}`;

test.describe('D-703 · PWA da Central abre sem rede depois da primeira visita', () => {
  test('registra o service worker e abre a tela de entrar, em qualquer rota, sem rede', async ({ page, context }) => {
    await page.goto(`${enderecoDaPrevia}/`);
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

    await context.setOffline(true);

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
    await page.goto(`${enderecoDaPrevia}/qualquer-coisa`);
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fqualquer-coisa$/);
  });
});
