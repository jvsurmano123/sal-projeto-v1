import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  FAZENDA_ID,
  adicionarSemeador,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosDaFazenda,
  eventosNovos,
  exigirUnicos,
  idsDosEventos,
  semear,
} from './apoio';

const LOTE_DE_CINQUENTA = 50;
const ROTA_DA_FUNCAO = '**/functions/v1/registrar-eventos';

type AparelhoSemeado = {
  readonly antes: ReadonlySet<string>;
  readonly semeados: ReadonlyArray<string>;
};

async function prepararAparelhoComCinquenta(page: Page, context: BrowserContext): Promise<AparelhoSemeado> {
  const antes = idsDosEventos(eventosDaFazenda());
  await emularAparelhoDeEntrada(page);
  await page.goto('/entrar?voltar=%2Fcampo');
  await entrarNoCampo(page, 'admin@serradourada.test');
  await adicionarSemeador(page);
  await context.setOffline(true);
  const semeados = await semear(page, {
    fazendaId: FAZENDA_ID,
    dia: diaNaFazenda(agoraDoProcesso()),
    quantidade: LOTE_DE_CINQUENTA,
    inicio: 0,
  });
  expect(semeados.length).toBe(LOTE_DE_CINQUENTA);
  return { antes, semeados };
}

async function reconectarEReenviar(page: Page, context: BrowserContext): Promise<void> {
  await page.unroute(ROTA_DA_FUNCAO);
  await context.setOffline(true);
  await context.setOffline(false);
  await esperarTudoEnviado(page);
}

test.describe('D-990 · sinal caindo no meio de um lote de 50: o banco fica com exatamente 50', () => {
  test('a rede cai no meio do lote e a volta reenvia só o que faltou', async ({ page, context }) => {
    const { antes, semeados } = await prepararAparelhoComCinquenta(page, context);
    let chamadas = 0;
    let segundaCortada = false;
    await page.route(ROTA_DA_FUNCAO, async (route) => {
      chamadas += 1;
      if (chamadas === 2) {
        segundaCortada = true;
        await route.abort('internetdisconnected');
        return;
      }
      await route.continue();
    });

    await context.setOffline(false);
    await page.reload();
    await expect.poll(() => segundaCortada, { timeout: 180_000, intervals: [2000] }).toBe(true);

    const parciais = eventosNovos(antes).length;
    expect(parciais).toBeGreaterThan(0);
    expect(parciais).toBeLessThan(LOTE_DE_CINQUENTA);

    await reconectarEReenviar(page, context);
    const novos = eventosNovos(antes);
    exigirUnicos(novos, LOTE_DE_CINQUENTA);
    const noBanco = idsDosEventos(novos);
    for (const id of semeados) expect(noBanco.has(id), id).toBe(true);
  });

  test('o servidor grava e a resposta se perde: a volta não duplica (D-897)', async ({ page, context }) => {
    const { antes, semeados } = await prepararAparelhoComCinquenta(page, context);
    let chamadas = 0;
    let respostaPerdida = false;
    await page.route(ROTA_DA_FUNCAO, async (route) => {
      chamadas += 1;
      if (chamadas === 2) {
        respostaPerdida = true;
        await route.fetch();
        await route.abort('internetdisconnected');
        return;
      }
      await route.continue();
    });

    await context.setOffline(false);
    await page.reload();
    await expect.poll(() => respostaPerdida, { timeout: 180_000, intervals: [2000] }).toBe(true);
    await expect.poll(() => eventosNovos(antes).length, { timeout: 60_000, intervals: [1000] }).toBe(LOTE_DE_CINQUENTA);

    await reconectarEReenviar(page, context);
    const novos = eventosNovos(antes);
    exigirUnicos(novos, LOTE_DE_CINQUENTA);
    const noBanco = idsDosEventos(novos);
    for (const id of semeados) expect(noBanco.has(id), id).toBe(true);
  });
});
