import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { PORTA_DA_PREVIA } from '../../vite.config';
import {
  FAZENDA_ID,
  adicionarAjustesDoAparelho,
  atualizarServiceWorker,
  duplicarFila,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosDaFazenda,
  eventosNovos,
  exigirUnicos,
  faixaDoCampo,
  idsDosEventos,
  marcarPayloadAntigo,
} from './apoio';

const PREVIA = `http://localhost:${String(PORTA_DA_PREVIA)}`;
const BASE_DO_CAMPO = `${PREVIA}/campo/${FAZENDA_ID}`;
const ROTA_DA_FUNCAO = '**/functions/v1/registrar-eventos';
const TOTAL_NA_FILA = 30;
const VERSAO_DO_PAYLOAD_ANTERIOR = 2;
const CALHA_DO_COCHO = 'a[href*="?lote="]';
const SUPLEMENTO_COM_SALDO = /Sal mineral/;

async function abrirOCampoNaPrevia(page: Page): Promise<void> {
  await emularAparelhoDeEntrada(page, 2);
  await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
  await entrarNoCampo(page, 'admin@serradourada.test');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'O que vai lançar?' })).toBeVisible({ timeout: 120_000 });
}

async function lancarUmCocho(page: Page): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/distribuicao`);
  await page.getByRole('button', { name: /Retiro do Brejão/ }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.locator(CALHA_DO_COCHO).filter({ hasText: SUPLEMENTO_COM_SALDO }).first().click();
  await expect(page.getByRole('heading', { name: 'Lançar distribuição' })).toBeVisible();
  await page.locator('#sacos-do-cocho').fill('1');
  await page.getByRole('button', { name: /^Salvar/ }).click();
  await expect(page).toHaveURL(new RegExp(`/campo/${FAZENDA_ID}/distribuicao$`));
}

const CAMINHO_DO_SERVICE_WORKER = join(process.cwd(), 'dist', 'sw.js');
let serviceWorkerOriginal = '';

test.beforeAll(() => {
  serviceWorkerOriginal = readFileSync(CAMINHO_DO_SERVICE_WORKER, 'utf8');
});

test.afterAll(() => {
  writeFileSync(CAMINHO_DO_SERVICE_WORKER, serviceWorkerOriginal);
});

test.describe('D-990 · atualização do app com 30 itens na fila, um deles com payload anterior', () => {
  test('o service worker novo assume e os 30 entram, o antigo convertido, sem perder nem duplicar', async ({
    page,
  }) => {
    const antes = idsDosEventos(eventosDaFazenda());
    await abrirOCampoNaPrevia(page);

    await page.route(ROTA_DA_FUNCAO, async (route) => {
      await route.abort('internetdisconnected');
    });

    await lancarUmCocho(page);
    await adicionarAjustesDoAparelho(page);
    const duplicados = await duplicarFila(page, TOTAL_NA_FILA);
    expect(duplicados.length).toBe(TOTAL_NA_FILA - 1);
    const antigo = duplicados[0];
    if (antigo === undefined) throw new Error('a fila não ganhou itens duplicados');
    await marcarPayloadAntigo(page, antigo, VERSAO_DO_PAYLOAD_ANTERIOR);

    await page.reload();
    await expect(faixaDoCampo(page, new RegExp(`${String(TOTAL_NA_FILA)} no aparelho`))).toBeVisible({
      timeout: 120_000,
    });

    await atualizarServiceWorker(page);
    await expect(faixaDoCampo(page, new RegExp(`${String(TOTAL_NA_FILA)} no aparelho`))).toBeVisible({
      timeout: 120_000,
    });

    await page.unroute(ROTA_DA_FUNCAO);
    await esperarTudoEnviado(page);

    const novos = eventosNovos(antes);
    exigirUnicos(novos, TOTAL_NA_FILA);
    const porId = new Map(novos.map((evento) => [evento.id, evento]));
    for (const { id } of novos) expect(porId.get(id)?.situacao).toBe('aceito');
    expect(porId.get(antigo)?.situacao).toBe('aceito');
    expect(porId.get(antigo)?.payloadVersao).toBe(3);
  });
});
