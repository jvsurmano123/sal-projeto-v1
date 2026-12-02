import { expect, test } from '@playwright/test';
import { PORTA_DE_DESENVOLVIMENTO } from '../vite.config';

test.describe('D-703 · manual seção 18 ponto 6 · pnpm --filter @central/app dev', () => {
  test('abre a Central num endereço próprio, separado do app atual, na tela de entrar', async ({ page }) => {
    await page.goto(`http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}/`);

    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
    await expect(page).toHaveTitle('Central Máxima');
  });
});
