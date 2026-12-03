import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, ligarOAutenticador } from '../acesso/passos';

const CONSULTOR = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';
const GERENTE = 'gerente@serradourada.test';
const SERRA_DOURADA = '/fazendas/5eed0003-0000-4000-8000-000000000001';
const MINUTOS_DO_FLUXO = 4;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

async function publicar(pagina: Page, titulo: RegExp) {
  await pagina.getByRole('button', { name: 'Publicar v1' }).click();
  const resumo = pagina.getByRole('dialog', { name: titulo });
  await resumo.getByRole('button', { name: 'Publicar v1' }).click();
  await expect(pagina.getByRole('button', { name: 'Publicar v2' })).toBeVisible();
}

test.describe.configure({ mode: 'serial' });

test('D-820 · D-310 · D-349 · D-080 · D-175 · pasto → lotação → planejamento → PAN → publicar → PDF com o consultor', async ({
  page,
}) => {
  test.setTimeout(MINUTOS_DO_FLUXO * MILISSEGUNDOS_POR_MINUTO);
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await ligarOAutenticador(page, CONSULTOR);
  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();

  await page.goto(`${SERRA_DOURADA}/pastos`);
  await page.getByRole('button', { name: 'Novo pasto' }).click();
  const novo = page.getByRole('dialog', { name: 'Novo pasto' });
  await novo.getByRole('textbox', { name: 'Nome do pasto' }).fill('Pasto do Teste e2e');
  await novo.getByRole('combobox', { name: 'Retiro' }).selectOption({ label: 'Sede' });
  await novo.getByRole('textbox', { name: /Área formada/ }).fill('42,5');
  await novo.getByRole('button', { name: 'Cadastrar pasto' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Pasto do Teste e2e' })).toBeVisible();

  await page.goto(`${SERRA_DOURADA}/lotacao`);
  await publicar(page, /Publicar a lotação v1/);

  await page.goto(`${SERRA_DOURADA}/planejamento-forrageiro`);
  await publicar(page, /Publicar o planejamento/);

  await page.goto(`${SERRA_DOURADA}/pan`);
  await page.getByRole('button', { name: 'Preencher com o uso atual' }).click();
  await publicar(page, /Publicar o PAN 2027 · v1/);

  await page.getByRole('link', { name: 'Entregar v1' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Entregar o PAN 2027 · v1' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
});

test('D-058 · D-715 · o gerente da fazenda não publica o PAN', async ({ page }) => {
  await page.goto('/');
  await entrar(page, GERENTE, SENHA_LOCAL_DO_SEED);
  await page.goto(`${SERRA_DOURADA}/pan`);
  await expect(page.getByRole('heading', { name: /PAN · Programa Anual de Nutrição 2027/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Publicar v/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Novo pasto' })).toHaveCount(0);
});

test('D-066 · D-715 · a consultora de outra fazenda não abre a Serra Dourada', async ({ page }) => {
  await page.goto('/');
  await entrar(page, CONSULTORA_B, SENHA_LOCAL_DO_SEED);
  await ligarOAutenticador(page, CONSULTORA_B);
  await page.goto(`${SERRA_DOURADA}/pan`);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' })).toBeVisible();
});
