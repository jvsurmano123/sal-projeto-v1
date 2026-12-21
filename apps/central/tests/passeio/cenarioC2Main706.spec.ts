import { expect, test, type Browser, type Page } from '@playwright/test';
import { PORTA_DE_DESENVOLVIMENTO } from '../../vite.config';
import { agoraDoProcesso, consultar, diaNaFazenda } from '../campo/apoio';
import { entrarCompleto } from './entrarCompleto.ts';

const SERRA = '5eed0003-0000-4000-8000-000000000001';
const FAZENDA = 'Fazenda Serra Dourada';
const CLIENTE = 'Agropecuária Serra Dourada Ltda';
const CONSULTOR = 'Rafael Moreira Castro';
const DETALHE = 'Almoço na estrada da visita mensal';
const MOTIVO = 'Restaurante de beira de estrada sem nota fiscal';
const VALOR_DIGITADO = '47,30';
const VALOR_EM_REAIS = /R\$\s47,30/;
const DIAS_DA_VISITA_DA_SEMENTE_ATE_HOJE = 2;
const MILISSEGUNDOS_POR_DIA = 86_400_000;
const ESPERA = 15_000;
const CONTEXTO = {
  baseURL: `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`,
  viewport: { width: 1440, height: 900 },
};

type DiaDaVisita = { readonly iso: string; readonly curto: string };

function diasDoCenario(): { readonly hoje: string; readonly visita: DiaDaVisita } {
  const hoje = diaNaFazenda(agoraDoProcesso());
  const meioDia = Date.parse(`${hoje}T12:00:00Z`);
  const iso = new Date(meioDia - DIAS_DA_VISITA_DA_SEMENTE_ATE_HOJE * MILISSEGUNDOS_POR_DIA).toISOString().slice(0, 10);
  return { hoje, visita: { iso, curto: `${iso.slice(8, 10)}/${iso.slice(5, 7)}` } };
}

async function comoPessoa(navegador: Browser, email: string, passos: (pagina: Page) => Promise<void>) {
  const pagina = await navegador.newPage(CONTEXTO);
  try {
    await entrarCompleto(pagina, email);
    await passos(pagina);
  } finally {
    await pagina.close();
  }
}

async function lancarDespesaSemComprovante(pagina: Page, visita: DiaDaVisita) {
  await pagina.goto('/despesas');
  await pagina.getByRole('button', { name: 'Lançar despesa' }).click({ timeout: ESPERA });
  const gaveta = pagina.getByRole('dialog', { name: 'Lançar despesa' });
  await gaveta.getByLabel('Tipo', { exact: true }).selectOption('Alimentação');
  await gaveta.getByLabel('Visita', { exact: true }).selectOption({ label: `${FAZENDA} · ${visita.curto}` });
  await expect(gaveta.getByLabel('Dia (dd/mm)', { exact: true })).toHaveValue(visita.curto);
  await gaveta.getByLabel('Valor (R$)', { exact: true }).fill(VALOR_DIGITADO);
  await gaveta.getByLabel('Detalhe', { exact: true }).fill(DETALHE);
  await gaveta.getByRole('checkbox', { name: 'Sem comprovante' }).check();
  await gaveta.getByLabel('Por que não há comprovante', { exact: true }).fill(MOTIVO);
  await gaveta.getByRole('button', { name: 'Adicionar cliente' }).click();
  await expect(gaveta.getByText(CLIENTE, { exact: true })).toBeVisible();
  await expect(gaveta.getByLabel('Parte (R$)', { exact: true })).toHaveValue(VALOR_DIGITADO);
  await gaveta.getByRole('button', { name: 'Lançar despesa' }).click();
  await expect(gaveta).toBeHidden({ timeout: ESPERA });
}

async function enviarOMes(pagina: Page) {
  const linha = pagina.getByRole('row').filter({ hasText: DETALHE });
  await expect(linha).toBeVisible({ timeout: ESPERA });
  await expect(linha).toContainText(VALOR_EM_REAIS);
  await pagina.getByRole('button', { name: 'Enviar para aprovação' }).click();
  await expect(pagina.getByRole('button', { name: 'Mês enviado' })).toBeDisabled({ timeout: ESPERA });
}

async function aprovarNaT303(pagina: Page) {
  await pagina.goto('/gestao/aprovacoes');
  await pagina.getByRole('tab', { name: /^Despesas e km/ }).click({ timeout: ESPERA });
  const lista = pagina.getByRole('list', { name: `Despesas enviadas de ${CONSULTOR}` });
  const item = lista.getByRole('listitem').filter({ hasText: DETALHE });
  await expect(item).toBeVisible({ timeout: ESPERA });
  await expect(item).toContainText('Sem comprovante');
  await expect(item).toContainText(`Motivo de não ter comprovante: ${MOTIVO}`);
  await expect(item).toContainText(new RegExp(`${CLIENTE}: R\\$\\s47,30 · repassado`));
  await item.getByRole('button', { name: 'Aprovar item' }).click();
  await expect(item).toHaveCount(0, { timeout: ESPERA });
}

async function conferirOExtratoDoDono(pagina: Page, visita: DiaDaVisita) {
  await pagina.goto(`/fazenda/${SERRA}/despesas`);
  const tabela = pagina.getByRole('table', { name: /^Despesas repassadas em / });
  const linha = tabela.getByRole('row').filter({ hasText: FAZENDA });
  await expect(linha).toHaveCount(1, { timeout: ESPERA });
  const celulas = linha.getByRole('cell');
  await expect(celulas.nth(0)).toHaveText(new RegExp(`^(${visita.iso}|${visita.curto}(/\\d{4})?)$`));
  await expect(celulas.nth(1)).toHaveText(FAZENDA);
  await expect(celulas.nth(2)).toHaveText(/^alimenta[cç][aã]o$/i);
  await expect(celulas.nth(4)).toHaveText(VALOR_EM_REAIS);
  await expect(tabela.getByRole('row', { name: /^Total repassado/ })).toContainText(VALOR_EM_REAIS);
  await expect(pagina.getByText(new RegExp(`^${CLIENTE} · `))).toBeVisible();
}

test.describe.configure({ timeout: 120_000 });
test.beforeAll(() => {
  consultar("UPDATE central.visita SET dia = dia - 1 WHERE id = '5eed0039-0000-4000-8000-000000000001'");
});

test('E3 · T-108 · T-303 · T-412 · D-976 · D-636 · a despesa sem comprovante vai do consultor ao extrato do dono', async ({
  browser,
}) => {
  const { hoje, visita } = diasDoCenario();
  test.skip(
    visita.iso.slice(0, 7) !== hoje.slice(0, 7),
    'A visita concluída da semente (hoje − 2) caiu no mês anterior e a tela do consultor só oferece as visitas do mês.',
  );
  await comoPessoa(browser, 'consultor@maxima.test', async (pagina) => {
    await lancarDespesaSemComprovante(pagina, visita);
    await enviarOMes(pagina);
  });
  await comoPessoa(browser, 'gestor@maxima.test', aprovarNaT303);
  await comoPessoa(browser, 'admin@serradourada.test', (pagina) => conferirOExtratoDoDono(pagina, visita));
});
