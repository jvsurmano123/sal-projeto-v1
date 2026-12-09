import { expect, test, type Page } from '@playwright/test';
import { PORTA_DA_PREVIA } from '../../vite.config';
import {
  FAZENDA_ID,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosDaFazenda,
  eventosNovos,
  exigirUnicos,
  idsDosEventos,
} from './apoio';

const PREVIA = `http://localhost:${String(PORTA_DA_PREVIA)}`;
const BASE_DO_CAMPO = `${PREVIA}/campo/${FAZENDA_ID}`;

const CALHA_DO_COCHO = 'a[href*="?lote="]';
const SUPLEMENTO_COM_SALDO = /Sal mineral/;

async function escolherRetiroComCochos(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Retiro do Brejão/ }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.locator(CALHA_DO_COCHO).filter({ hasText: SUPLEMENTO_COM_SALDO }).first().waitFor();
}

async function lancarPrimeiroCocho(page: Page, sacos: number): Promise<void> {
  await page.locator(CALHA_DO_COCHO).filter({ hasText: SUPLEMENTO_COM_SALDO }).first().click();
  await expect(page.getByRole('heading', { name: 'Lançar distribuição' })).toBeVisible();
  await page.locator('#sacos-do-cocho').fill(String(sacos));
  await page.getByRole('button', { name: /^Salvar/ }).click();
  await expect(page).toHaveURL(new RegExp(`/campo/${FAZENDA_ID}/distribuicao$`));
}

test.describe.configure({ mode: 'serial' });

test.describe('D-990 · #223 · modo avião: 4 sacos em 3 cochos, fecha e reabre sem rede e envia tudo', () => {
  test('o banco fica com exatamente 3 distribuições e o dia no fuso da fazenda', async ({ page, context }) => {
    await emularAparelhoDeEntrada(page);
    const antes = idsDosEventos(eventosDaFazenda());

    await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
    await entrarNoCampo(page, 'suplementador@serradourada.test');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'O que vai lançar?' })).toBeVisible({ timeout: 120_000 });

    await page.goto(`${BASE_DO_CAMPO}/distribuicao`);
    await escolherRetiroComCochos(page);

    await context.setOffline(true);
    await expect(page.getByRole('status', { name: /Sem sinal/ })).toBeVisible();
    await lancarPrimeiroCocho(page, 1);
    await lancarPrimeiroCocho(page, 1);
    await lancarPrimeiroCocho(page, 2);
    await expect(page.getByRole('status', { name: /Sem sinal · 3 no aparelho/ })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('status', { name: /Sem sinal · 3 no aparelho/ })).toBeVisible({ timeout: 120_000 });
    await page.goto(`${BASE_DO_CAMPO}/distribuicao`);
    await expect(page.getByRole('status', { name: /Sem sinal · 3 no aparelho/ })).toBeVisible();

    await context.setOffline(false);
    await esperarTudoEnviado(page);

    const novos = eventosNovos(antes);
    exigirUnicos(novos, 3);
    const hoje = diaNaFazenda(agoraDoProcesso());
    for (const evento of novos) {
      expect(evento.tipo).toBe('distribuicao');
      expect(evento.diaFato).toBe(hoje);
      expect(evento.situacao).toBe('aceito');
    }
  });
});
