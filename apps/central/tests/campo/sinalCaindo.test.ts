import { expect, test, type Page } from '@playwright/test';
import {
  FAZENDA_ID,
  adicionarSemeador,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  eventosDaFazenda,
  eventosNovos,
  exigirUnicos,
  idsDosEventos,
  esperarFilaVazia,
  semear,
} from './apoio';

const LOTE_DE_CINQUENTA = 50;
const ROTA_DA_FUNCAO = '**/functions/v1/registrar-eventos';
const INTERVALO_DA_ESPERA = 2000;
const LIMITE_DA_ESPERA_EM_MS = 240_000;

type AparelhoSemeado = {
  readonly antes: ReadonlySet<string>;
  readonly semeados: ReadonlyArray<string>;
};

async function prepararAparelhoComCinquenta(page: Page): Promise<AparelhoSemeado> {
  const antes = idsDosEventos(eventosDaFazenda());
  await emularAparelhoDeEntrada(page);
  await page.goto('/entrar?voltar=%2Fcampo');
  await entrarNoCampo(page, 'admin@serradourada.test');
  await adicionarSemeador(page);
  const semeados = await semear(page, {
    fazendaId: FAZENDA_ID,
    dia: diaNaFazenda(agoraDoProcesso()),
    quantidade: LOTE_DE_CINQUENTA,
    inicio: 0,
  });
  expect(semeados.length).toBe(LOTE_DE_CINQUENTA);
  return { antes, semeados };
}

async function dispararEnvio(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.dispatchEvent(new Event('online'));
  });
}

async function esperarNoBanco(antes: ReadonlySet<string>, quantidade: number): Promise<void> {
  await expect
    .poll(() => eventosNovos(antes).length, { timeout: LIMITE_DA_ESPERA_EM_MS, intervals: [INTERVALO_DA_ESPERA] })
    .toBeGreaterThanOrEqual(quantidade);
}

function conferirCinquenta(antes: ReadonlySet<string>, semeados: ReadonlyArray<string>): void {
  const novos = eventosNovos(antes);
  exigirUnicos(novos, LOTE_DE_CINQUENTA);
  const noBanco = idsDosEventos(novos);
  for (const id of semeados) expect(noBanco.has(id), id).toBe(true);
}

test.describe('D-990 · sinal caindo no meio de um lote de 50: o banco fica com exatamente 50', () => {
  test('a rede cai no meio do lote e a volta reenvia só o que faltou', async ({ page }) => {
    const { antes, semeados } = await prepararAparelhoComCinquenta(page);
    let chamadas = 0;
    let segundaCortada = false;
    await page.route(ROTA_DA_FUNCAO, async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      chamadas += 1;
      if (chamadas === 2) {
        segundaCortada = true;
        await route.abort('internetdisconnected');
        return;
      }
      await route.continue();
    });
    await dispararEnvio(page);
    await expect
      .poll(() => segundaCortada, { timeout: LIMITE_DA_ESPERA_EM_MS, intervals: [INTERVALO_DA_ESPERA] })
      .toBe(true);

    const parciais = eventosNovos(antes).length;
    expect(parciais).toBeGreaterThan(0);
    expect(parciais).toBeLessThan(LOTE_DE_CINQUENTA);

    await page.unroute(ROTA_DA_FUNCAO);
    await dispararEnvio(page);
    await esperarNoBanco(antes, LOTE_DE_CINQUENTA);
    await esperarFilaVazia(page);
    conferirCinquenta(antes, semeados);
  });

  test('o servidor grava e a resposta se perde: a volta não duplica (D-897)', async ({ page }) => {
    const { antes, semeados } = await prepararAparelhoComCinquenta(page);
    let chamadas = 0;
    let respostaPerdida = false;
    await page.route(ROTA_DA_FUNCAO, async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      chamadas += 1;
      if (chamadas === 2) {
        respostaPerdida = true;
        await route.fetch();
        await route.abort('internetdisconnected');
        return;
      }
      await route.continue();
    });
    await dispararEnvio(page);
    await expect
      .poll(() => respostaPerdida, { timeout: LIMITE_DA_ESPERA_EM_MS, intervals: [INTERVALO_DA_ESPERA] })
      .toBe(true);
    await esperarNoBanco(antes, LOTE_DE_CINQUENTA);

    await page.unroute(ROTA_DA_FUNCAO);
    await dispararEnvio(page);
    await esperarFilaVazia(page);
    conferirCinquenta(antes, semeados);
  });
});
