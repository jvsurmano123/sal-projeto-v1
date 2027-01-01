import { expect, test, type Page } from '@playwright/test';
import { PORTA_DE_DESENVOLVIMENTO } from '../../vite.config';
import { consultar } from '../campo/apoio';
import { entrarCompleto } from './entrarCompleto.ts';
import { entregarAoCliente } from './entregarAoCliente.ts';

const ENDERECO = `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`;
const SERRA = '5eed0003-0000-4000-8000-000000000001';
const PERGUNTA = 'Cocho limpo e sem sobra velha';
const CODIGO_DA_PERGUNTA = 'cocho-limpo';
const OBJETIVO = 'Visita avulsa';
const TEXTO_DO_RELATORIO = 'Cochos conferidos com a equipe.';
const ESPERA = 30_000;
const ESPERA_DO_PDF = 60_000;
// O aparelho tenta enviar a cada 60 s: a espera precisa passar de um intervalo inteiro.
const ESPERA_DO_ENVIO = 90_000;
const CELULAR = { width: 412, height: 915 };
const COMPUTADOR = { width: 1440, height: 900 };

async function prepararOCelular(pagina: Page) {
  await pagina.goto(`/campo/${SERRA}`);
  const preparar = pagina.getByRole('button', { name: 'Baixar dados de hoje' });
  const grade = pagina.getByRole('heading', { name: 'O que vai lançar?' });
  await expect(preparar.or(grade)).toBeVisible({ timeout: ESPERA_DO_PDF });
  if (await preparar.isVisible()) await preparar.click();
  await expect(grade).toBeVisible({ timeout: ESPERA_DO_PDF });
}

async function responderNoCelular(pagina: Page) {
  await pagina.goto(`/campo/${SERRA}/visita`);
  await pagina.getByRole('link', { name: 'Abrir visita avulsa' }).click({ timeout: ESPERA });
  await pagina.getByLabel('Km inicial do veículo').fill('1000');
  await pagina.getByRole('button', { name: 'Fazer check-in' }).click();
  await pagina.getByRole('button', { name: new RegExp(PERGUNTA) }).click({ timeout: ESPERA });
  await pagina.getByRole('radio', { name: 'Ok', exact: true }).click();
  await pagina.getByRole('button', { name: 'Salvar item' }).click();
  await expect(pagina.getByRole('button', { name: `${PERGUNTA} Ok` })).toBeVisible({ timeout: ESPERA });
  await pagina.getByRole('button', { name: 'Ir para a saída' }).click();
  await pagina.getByLabel('Km final do veículo').fill('1080');
  await pagina.getByRole('button', { name: 'Encerrar visita' }).click();
}

function visitaRespondida(): string {
  return consultar(
    `SELECT id FROM central.visita WHERE fazenda_id = '${SERRA}' AND objetivo = '${OBJETIVO}'
     AND situacao = 'concluida' AND roteiro -> 0 ->> 'itemId' = '${CODIGO_DA_PERGUNTA}' ORDER BY criado_em DESC LIMIT 1`,
  );
}

test('SAA-263 · a visita respondida no celular abre no computador com a pergunta escrita e vira PDF', async ({
  browser,
}) => {
  const contexto = await browser.newContext({
    baseURL: ENDERECO,
    viewport: CELULAR,
    geolocation: { latitude: -15.6, longitude: -56.1, accuracy: 10 },
    permissions: ['geolocation'],
  });
  const pagina = await contexto.newPage();
  await entrarCompleto(pagina, 'consultor@maxima.test');
  await prepararOCelular(pagina);
  await responderNoCelular(pagina);
  await expect.poll(visitaRespondida, { timeout: ESPERA_DO_ENVIO }).not.toBe('');
  const visita = visitaRespondida();

  await pagina.setViewportSize(COMPUTADOR);
  for (const caminho of ['/agenda', '/agenda/roteiro', '/meu-dia']) {
    await pagina.goto(caminho);
    await expect(pagina.getByText(OBJETIVO, { exact: true }).first()).toBeVisible({ timeout: ESPERA });
  }
  await pagina.goto(`/visitas/${visita}/relatorio`);
  await expect(pagina.getByText(PERGUNTA, { exact: true })).toBeVisible({ timeout: ESPERA });
  await expect(pagina.getByText(CODIGO_DA_PERGUNTA)).toHaveCount(0);
  const resumo = pagina.getByRole('textbox', { name: 'Resumo para o cliente' });
  await resumo.fill(TEXTO_DO_RELATORIO);
  await resumo.blur();
  await expect(pagina.getByText(/^Salvo às /)).toBeVisible({ timeout: ESPERA });
  await entregarAoCliente(pagina);
  await contexto.close();
});
