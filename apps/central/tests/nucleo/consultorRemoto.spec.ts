import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';
import { PAGINA_DA_SERRA_DOURADA } from './telasDaPaginaDoCliente';

const CONSULTOR = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';

async function aceitarTermoSeAparecer(page: Page) {
  const aceite = page.getByRole('checkbox', { name: /Li e aceito o termo de uso/ });
  await aceite.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
  if ((await aceite.count()) === 0) return;
  await aceite.check();
  await page.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(aceite).toHaveCount(0, { timeout: 20_000 });
}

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
  await expect(page.getByRole('button', { name: /Cadastrar/ })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/fechamento-de-consumo`);
  await expect(page.getByRole('region', { name: 'Documento Fechamento de consumo' })).toBeVisible();
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/formulas`);
  await expect(page.getByRole('form', { name: 'Novo suplemento' })).toBeVisible();

  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/projecao-de-rebanho`);
  await expect(page.getByRole('heading', { level: 2, name: /^Projeção de rebanho/ })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Cabeças projetadas por categoria e mês' })).toBeVisible();

  await page.goto('/assistente');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Indisponível: falta configurar o provedor de IA' }),
  ).toBeVisible();
  await page.goto('/perfil/agentes');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Indisponível: falta configurar o provedor de IA' }),
  ).toBeVisible();
});

test('consultora B é negada na fazenda do consultor A', async ({ page }) => {
  await page.goto('/');
  await entrar(page, CONSULTORA_B, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTORA_B);
  await aceitarTermoSeAparecer(page);
  await page.goto(`${PAGINA_DA_SERRA_DOURADA}/lotes`);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' })).toBeVisible();
});
