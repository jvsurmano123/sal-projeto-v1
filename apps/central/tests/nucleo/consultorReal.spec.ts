import { expect, test } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { aceitarTermoSeAparecer, entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';
import { PAGINA_DA_SERRA_DOURADA } from './telasDaPaginaDoCliente';

const CONSULTOR = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';
// Nome só deste arquivo: o teste de integração grava 'QA-CONSULTOR-…' no mesmo banco e esconderia uma falha daqui.
const QA = 'QA-NUCLEO-20261222';

test.describe.configure({ mode: 'serial' });

test('consultor valida rebanho, nutrição, projeção, dieta e confinamento no banco real', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTOR);
  await aceitarTermoSeAparecer(page);
  await page.goto('/carteira');
  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes`);
  await expect(page.getByRole('heading', { level: 2, name: 'Rebanho' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Lotes' }).getByRole('link').first()).toBeVisible();
  await page.getByRole('table', { name: 'Lotes' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 2, name: /L-/ })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/historicos-do-rebanho`);
  await expect(page.getByRole('combobox', { name: 'Período' })).toHaveValue('sem eventos');
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/compras-e-vendas`);
  await expect(page.getByText('Nenhuma compra ou venda no período.')).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/fechamento-de-consumo`);
  await expect(page.getByRole('region', { name: 'Documento Fechamento de consumo' })).toBeVisible();
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/formulas`);
  await expect(page.getByRole('form', { name: 'Novo suplemento' })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/projecao-de-rebanho`);
  await expect(page.getByRole('heading', { level: 2, name: /^Projeção de rebanho/ })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Cabeças projetadas por categoria e mês' })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/dieta-planejada`);
  await page.getByRole('button', { name: '+ Sistema' }).click();
  await page.getByLabel('Nome', { exact: true }).last().fill(QA);
  await page.getByLabel('Ingredientes (separados por vírgula)').last().fill('Milho');
  await page.getByLabel('kg/cab/dia').last().fill('10');
  await page.getByLabel('Milho · %').last().fill('100');
  const gravacao = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/functions/v1/guardar-dieta-planejada'),
  );
  await page.getByRole('button', { name: 'Salvar dieta' }).click();
  expect((await gravacao).ok()).toBe(true);
  await expect(page.getByLabel('Nome', { exact: true }).last()).toHaveValue(QA);
  await page.reload();
  await expect(page.getByLabel('Nome', { exact: true }).last()).toHaveValue(QA);

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/confinamento`);
  await page.getByRole('button', { name: '+ Novo giro' }).click();
  await page.getByLabel('Currais').fill(QA);
  await page.getByLabel('Entrada', { exact: true }).fill('2026-11-01');
  await page.getByLabel('Cabeças').fill('10');
  await page.getByLabel('Peso de entrada (kg)').fill('300');
  await page.getByRole('button', { name: 'Salvar giro' }).click();
  await expect(page.getByRole('table', { name: 'Giros do confinamento' }).getByText(QA).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('table', { name: 'Giros do confinamento' }).getByText(QA).first()).toBeVisible();
});

test('consultora B é negada na fazenda do consultor A', async ({ page }) => {
  await page.goto('/');
  await entrar(page, CONSULTORA_B, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTORA_B);
  await aceitarTermoSeAparecer(page);
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes`);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' })).toBeVisible();
});

test('o consultor continua entrando com o segundo fator', async ({ page }) => {
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTOR);
  await aceitarTermoSeAparecer(page);
  await page.goto('/carteira');
  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();
});
