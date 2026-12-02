import { expect, test } from '@playwright/test';
import { codigoDoAutenticador } from '../tests/acesso/codigoDoAutenticador';
import { lerConfiguracaoDaFumaca } from './configuracao';

const configuracao = lerConfiguracaoDaFumaca(process.env);

test('issue 356 · D-740 · D-910 · fumaça: entra com 2FA, abre a carteira e uma fazenda, sem gravar nada', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
  await page.getByLabel('E-mail').fill(configuracao.email);
  await page.getByLabel('Senha').fill(configuracao.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page.getByRole('heading', { name: 'Segunda confirmação' })).toBeVisible();
  await page
    .getByLabel('Código do app autenticador')
    .fill(
      codigoDoAutenticador(configuracao.segredoDoAutenticador, Math.round(performance.timeOrigin + performance.now())),
    );
  await page.getByRole('button', { name: 'Confirmar' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();
  const fazendas = page.getByRole('table').getByRole('link');
  await expect(fazendas.first()).toBeVisible();
  const fazenda =
    configuracao.fazenda === undefined ? fazendas.first() : fazendas.filter({ hasText: configuracao.fazenda });
  await fazenda.click();

  await expect(page).toHaveURL(/\/fazendas\/[^/]+\/pastos$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Esta fazenda não está na sua carteira' })).toHaveCount(0);
  await expect(page.getByRole('tab', { selected: true })).toHaveText('Pastos');
});
