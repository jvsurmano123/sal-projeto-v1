import { expect, test } from '@playwright/test';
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
const PRIMEIRO_LOTE_DO_ENVIO = 25;

test.describe.configure({ mode: 'serial' });

test.describe('D-990 · sinal caindo no meio de um lote de 50: o banco fica com exatamente 50', () => {
  test('a volta do sinal reenvia só o que faltou, sem perder nem duplicar', async ({ page, context }) => {
    await emularAparelhoDeEntrada(page);
    const antes = idsDosEventos(eventosDaFazenda());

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

    let chamadas = 0;
    await page.route('**/functions/v1/registrar-eventos', async (route) => {
      chamadas += 1;
      if (chamadas === 2) {
        await route.abort('internetdisconnected');
        return;
      }
      await route.continue();
    });

    await context.setOffline(false);
    await page.reload();
    await expect
      .poll(() => eventosNovos(antes).length, { timeout: 180_000, intervals: [2000] })
      .toBe(PRIMEIRO_LOTE_DO_ENVIO);

    await page.unroute('**/functions/v1/registrar-eventos');
    await context.setOffline(true);
    await context.setOffline(false);
    await esperarTudoEnviado(page);

    const novos = eventosNovos(antes);
    exigirUnicos(novos, LOTE_DE_CINQUENTA);
    const noBanco = idsDosEventos(novos);
    for (const id of semeados) expect(noBanco.has(id), id).toBe(true);
  });
});
