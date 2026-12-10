import { expect, test } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';

const GESTOR = 'gestor@maxima.test';
const FAZENDA_SANTA_LUZIA = '5eed0003-0000-4000-8000-000000000002';

test('D-910 · D-066 · D-841 · S-01 · a casca do PC lê a carteira pelo vínculo no Supabase local semeado', async ({
  page,
}) => {
  await page.goto('/');
  await entrar(page, GESTOR, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, GESTOR);

  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();
  const tabela = page.getByRole('table');
  await expect(tabela.getByRole('link', { name: 'Agropecuária Serra Dourada Ltda' })).toBeVisible();
  await expect(tabela.getByText('Pecuária Santa Luzia Ltda')).toHaveCount(0);
  await expect(page.getByText('1 cliente · 1 fazenda')).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Navegação principal' });
  await expect(menu.getByRole('link', { name: /Padrões/ })).toHaveCount(0);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();

  await tabela.getByRole('link', { name: 'Agropecuária Serra Dourada Ltda' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Agropecuária Serra Dourada Ltda' })).toBeVisible();
  const abas = page.getByRole('tablist', { name: 'Abas da fazenda' });
  await expect(abas.getByRole('tab', { selected: true })).toHaveText('Visão');
  await abas.getByRole('tab', { name: 'Visão' }).press('ArrowRight');
  await expect(page).toHaveURL(/\/fazendas\/5eed0003-0000-4000-8000-000000000001\/lotes$/);
  await expect(abas.getByRole('tab', { selected: true })).toHaveText('Rebanho');

  await page.goto(`/fazendas/${FAZENDA_SANTA_LUZIA}/pastos`);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' })).toBeVisible();
  await page.getByRole('link', { name: 'Voltar à carteira' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();
});
