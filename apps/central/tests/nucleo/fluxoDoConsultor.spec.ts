import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';
import { consultar, FAZENDA_ID } from '../campo/apoio';
import { PAGINA_DA_SERRA_DOURADA, varrerAsTelasDaPaginaDoCliente } from './telasDaPaginaDoCliente';

const CONSULTOR = 'consultor@maxima.test';
const CONSULTORA_B = 'consultora-b@maxima.test';
const GERENTE = 'gerente@serradourada.test';
const SERRA_DOURADA = PAGINA_DA_SERRA_DOURADA;
const MINUTOS_DO_FLUXO = 4;
const MINUTOS_DA_VARREDURA = 10;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

function anoDoPanDaSemente(): string {
  const ano = consultar(`SELECT ano FROM central.documento WHERE fazenda_id = '${FAZENDA_ID}' AND tipo = 'pan'`);
  expect(ano, 'o banco não devolveu um único PAN da semente').toMatch(/^\d{4}$/);
  return ano;
}

async function publicarComResumo(pagina: Page, versao: number, titulo: RegExp) {
  const rotulo = `Publicar v${String(versao)}`;
  await pagina.getByRole('button', { name: rotulo }).click();
  const resumo = pagina.getByRole('dialog', { name: titulo });
  await resumo.getByRole('button', { name: rotulo }).click();
}

async function publicarDireto(pagina: Page) {
  await pagina.getByRole('button', { name: 'Publicar v1' }).click();
}

test.describe.configure({ mode: 'serial' });

test('D-820 · D-310 · D-349 · D-080 · D-175 · pasto → lotação → planejamento → PAN → publicar → PDF com o consultor', async ({
  page,
}) => {
  test.setTimeout(MINUTOS_DO_FLUXO * MILISSEGUNDOS_POR_MINUTO);
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTOR);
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
  await page
    .getByRole('textbox', { name: /Recomendação de manejo/ })
    .fill('Manter os lotes nas águas e conferir a pesagem do Pasto do Teste e2e.');
  await publicarComResumo(page, 1, /Publicar a lotação v1/);
  await expect(page.getByText('Publicada v1')).toBeVisible();

  await page.goto(`${SERRA_DOURADA}/planejamento-forrageiro`);
  await page
    .getByRole('textbox', { name: 'Recomendação do consultor' })
    .fill('Manter a silagem da seca e vender os bois que passam do suporte.');
  await publicarDireto(page);
  await expect(page.getByText('Publicado v1')).toBeVisible();

  const ano = anoDoPanDaSemente();
  const pan = `PAN ${ano}`;
  await page.goto(`${SERRA_DOURADA}/pan?ano=${ano}`);
  const garrote = page.getByRole('textbox', { name: 'Garrote · jan · g/cab/dia' });
  await garrote.fill('90');
  await garrote.press('Enter');
  await expect(page.getByRole('button', { name: 'Publicar v2' })).toBeVisible();
  await publicarComResumo(page, 2, new RegExp(`Publicar o ${pan} · v2`));
  await expect(page.getByText(`${pan} · v2 publicado. Vale a partir de hoje.`)).toBeVisible();

  await page.getByRole('link', { name: 'Entregar v2' }).click();
  await expect(page.getByRole('heading', { level: 2, name: `Entregar o ${pan} · v2` })).toBeVisible();
  await page.getByRole('button', { name: 'Entregar v2' }).click();
  await expect(page.getByRole('button', { name: 'Baixar PDF' })).toBeEnabled();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
});

test('T-200 a T-294 · todas as telas da página do cliente abrem por navegação', async ({ page }) => {
  test.setTimeout(MINUTOS_DA_VARREDURA * MILISSEGUNDOS_POR_MINUTO);
  await page.goto('/');
  await entrar(page, CONSULTOR, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTOR);
  await expect(page.getByRole('heading', { level: 1, name: 'Carteira' })).toBeVisible();
  const comExemplo = await varrerAsTelasDaPaginaDoCliente(page);
  console.log('telas com dados de exemplo:', comExemplo.join(', '));
});

test('D-058 · D-715 · o gerente da fazenda não entra na Central para publicar o PAN', async ({ page }) => {
  await page.goto('/');
  await entrar(page, GERENTE, SENHA_LOCAL_DO_SEED);
  await expect(page.getByRole('heading', { level: 1, name: 'Seu acesso é pelo app atual' })).toBeVisible();
  await page.goto(`${SERRA_DOURADA}/pan`);
  await expect(page.getByRole('heading', { name: /PAN · Programa Anual de Nutrição/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Publicar v/ })).toHaveCount(0);
});

test('D-066 · D-715 · a consultora de outra fazenda não abre a Serra Dourada', async ({ page }) => {
  await page.goto('/');
  await entrar(page, CONSULTORA_B, SENHA_LOCAL_DO_SEED);
  await passarPelaSegundaConfirmacao(page, CONSULTORA_B);
  await page.goto(`${SERRA_DOURADA}/pan`);
  await expect(page.getByRole('heading', { level: 1, name: 'Esta fazenda não está na sua carteira' })).toBeVisible();
});
