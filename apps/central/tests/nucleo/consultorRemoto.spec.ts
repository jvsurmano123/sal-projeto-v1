import { expect, test } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { aceitarTermoSeAparecer, entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';
import { PAGINA_DA_SERRA_DOURADA } from './telasDaPaginaDoCliente';

const CONSULTOR = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';

test.describe.configure({ mode: 'serial' });

test('consultor lê rebanho, nutrição e projeção no banco de teste', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTOR);
  await aceitarTermoSeAparecer(page);
  await page.goto('/carteira');
  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes`);
  await expect(page.getByRole('table', { name: 'Lotes' }).getByRole('link').first()).toBeVisible();
  await page.getByRole('table', { name: 'Lotes' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 2, name: /L-/ })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes-encerrados`);
  await expect(page.getByText('Nenhum lote encerrado.')).toBeVisible();
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/historicos-do-rebanho`);
  await expect(page.getByRole('combobox', { name: 'Período' })).toHaveValue('sem eventos');
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/compras-e-vendas`);
  await expect(page.getByText('Nenhuma compra ou venda no período.')).toBeVisible();
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes-em-massa`);
  await expect(page.getByRole('complementary', { name: 'Onde lançar' })).toContainText(
    'O cadastro de lotes em massa não é feito por esta tela.',
  );
  await expect(page.getByRole('button', { name: /Cadastrar/ })).toHaveCount(0);

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/fechamento-de-consumo`);
  await expect(page.getByRole('region', { name: 'Documento Fechamento de consumo' })).toBeVisible();
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/formulas`);
  await expect(page.getByRole('form', { name: 'Novo suplemento' })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/projecao-de-rebanho`);
  await expect(page.getByRole('heading', { level: 2, name: /^Projeção de rebanho/ })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Cabeças projetadas por categoria e mês' })).toBeVisible();
});

test('consultora B é negada na fazenda do consultor A', async ({ page }) => {
  await page.goto('/');
  await entrar(page, CONSULTORA_B, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTORA_B);
  await aceitarTermoSeAparecer(page);
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes`);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' })).toBeVisible();
});
