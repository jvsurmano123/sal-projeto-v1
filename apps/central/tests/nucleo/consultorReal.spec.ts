import { expect, test } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, ligarOAutenticador, passarPelaSegundaConfirmacao } from '../acesso/passos';
import { PAGINA_DA_SERRA_DOURADA } from './telasDaPaginaDoCliente';

const CONSULTOR = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';
const QA = 'QA-CONSULTOR-20261204';

async function aceitarTermoSeAparecer(page: import('@playwright/test').Page) {
  const aceite = page.getByRole('checkbox', { name: /Li e aceito o termo de uso/ });
  await aceite.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
  if ((await aceite.count()) === 0) return;
  await aceite.check();
  await page.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(aceite).toHaveCount(0, { timeout: 20_000 });
}

test.describe.configure({ mode: 'serial' });

test('consultor valida rebanho, nutrição, projeção, dieta, confinamento e IA indisponível no banco real', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await ligarOAutenticador(page, CONSULTOR);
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
  await page.getByRole('button', { name: 'Salvar dieta' }).click();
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
  await ligarOAutenticador(page, CONSULTORA_B);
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
