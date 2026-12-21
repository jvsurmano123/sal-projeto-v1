import { expect, test } from '@playwright/test';
import { FAZENDA_ID, entrarNoCampo } from './apoio';

test('SAA-57 · clique real em Sim no reservatório perto do rodapé (desktop 1280x900)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/entrar?voltar=%2Fcampo');
  await entrarNoCampo(page, 'suplementador@serradourada.test');
  await page.goto(`/campo/${FAZENDA_ID}/distribuicao`);
  await page.getByRole('button', { name: /Retiro do Brejão/ }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.locator('section[aria-label^="Lançar "]').first()).toBeVisible({ timeout: 120_000 });
  const sim = page.getByRole('radio', { name: 'Sim' });
  await page.evaluate(() => {
    const botoes = Array.from(document.querySelectorAll('[role="radio"]'));
    const botao = botoes.find((b) => b.textContent.trim() === 'Sim');
    if (botao !== undefined) window.scrollBy(0, botao.getBoundingClientRect().top - 581);
  });
  expect((await sim.boundingBox())?.y).toBeGreaterThan(500);
  await sim.click();
  await expect(sim).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Tinha antes', { exact: true })).toBeVisible();
});
