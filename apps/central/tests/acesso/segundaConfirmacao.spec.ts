import { expect, test } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { digitarOCodigoDoApp, entrar, ligarOAutenticador, umCodigoDeReserva } from './passos';

const CONSULTORA = 'consultora-b@maxima.test';

test.describe.configure({ mode: 'serial' });

test.describe('D-740 · T-004 · verificação em duas etapas com o Supabase local semeado', () => {
  test('primeira vez: liga o app com o QR code, confirma o primeiro código e vê os 8 códigos de reserva', async ({
    page,
  }) => {
    await page.goto('/');
    await entrar(page, CONSULTORA, SENHA_LOCAL_DO_SEED);

    await ligarOAutenticador(page, CONSULTORA);

    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Códigos de reserva' })).toHaveCount(0);
  });

  test('nas próximas entradas, não passa do login sem o código do app; código errado diz como resolver', async ({
    page,
  }) => {
    await page.goto('/fazendas/serra-dourada');
    await entrar(page, CONSULTORA, SENHA_LOCAL_DO_SEED);

    await expect(page.getByRole('heading', { name: 'Segunda confirmação' })).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Segunda confirmação' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toHaveCount(0);

    await page.getByLabel('Código do app autenticador').fill('000000');
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByRole('alert')).toContainText('Código errado');
    await expect(page.getByRole('alert')).toContainText('Restam 4 tentativas');

    await digitarOCodigoDoApp(page, CONSULTORA);
    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toBeVisible();
  });

  test('5 códigos errados seguidos pedem novo login', async ({ page }) => {
    await page.goto('/');
    await entrar(page, CONSULTORA, SENHA_LOCAL_DO_SEED);

    for (let tentativa = 1; tentativa <= 5; tentativa += 1) {
      await page.getByLabel('Código do app autenticador').fill('000000');
      await page.getByRole('button', { name: 'Confirmar' }).click();
      if (tentativa < 5) await expect(page.getByRole('alert')).toContainText('Código errado');
    }

    await expect(page.getByRole('heading', { name: 'Entre de novo' })).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
  });

  test('sem o celular, um código de reserva desliga o app perdido e pede para ligar um novo', async ({ page }) => {
    const codigo = umCodigoDeReserva(CONSULTORA, 0);
    await page.goto('/');
    await entrar(page, CONSULTORA, SENHA_LOCAL_DO_SEED);

    await page.getByRole('button', { name: 'Usar um código de reserva' }).click();
    await page.getByLabel('Código de reserva').fill(codigo);
    await page.getByRole('button', { name: 'Usar código de reserva' }).click();

    await ligarOAutenticador(page, CONSULTORA);
    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toBeVisible();
  });
});
