import { devices, expect, test } from '@playwright/test';
import {
  adicionarSemeador,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosDaFazenda,
  FAZENDA_ID,
  lancarFato,
} from './apoio';
import { lerDadosDaCompra, reenvioNoBanco, rejeitarNoBanco } from './apoioDaRecusa';

const APARELHO = devices['Pixel 7'];
const MOTIVO = 'Sem GTA da compra';

test.describe('C4 · D-970 · a recusa volta ao campo com o motivo e o reenvio vira nova versão', () => {
  test('o gerente lança a compra, o admin recusa, o gerente corrige a GTA e reenvia ligado à recusada', async ({
    browser,
  }) => {
    const contexto = await browser.newContext({ ...APARELHO });
    const pagina = await contexto.newPage();
    await emularAparelhoDeEntrada(pagina);
    await pagina.goto('/entrar?voltar=%2Fcampo');
    await entrarNoCampo(pagina, 'gerente@serradourada.test');
    await adicionarSemeador(pagina);

    const compra = await lerDadosDaCompra(pagina);
    const idDaCompra = await lancarFato(pagina, diaNaFazenda(agoraDoProcesso()), {
      tipo: 'compra',
      payload: {
        loteId: compra.loteId,
        novoNome: null,
        pastoId: compra.pastoId,
        linhas: [{ ...compra.linha, cabecas: 3, pesoMedioKg: null }],
        gta: null,
      },
    });
    await esperarTudoEnviado(pagina);
    await expect
      .poll(() => eventosDaFazenda().find(({ id }) => id === idDaCompra)?.situacao, { timeout: 60_000 })
      .toBe('aguardando_aprovacao');

    rejeitarNoBanco(idDaCompra, 'admin@serradourada.test', MOTIVO);

    await pagina.goto(`/campo/${FAZENDA_ID}/pendencias`);
    await pagina.evaluate(() => {
      window.dispatchEvent(new Event('online'));
    });
    await expect(pagina.getByText(`Quem aprova recusou: ${MOTIVO}`)).toBeVisible({ timeout: 120_000 });

    await pagina.getByRole('link', { name: 'Corrigir e reenviar' }).click();
    await pagina.getByLabel('GTA').fill('MT-2026-0001');
    await pagina.getByRole('button', { name: 'Salvar correção' }).click();

    await expect.poll(() => reenvioNoBanco(idDaCompra), { timeout: 180_000, intervals: [2000] }).not.toBeNull();
    const reenvio = reenvioNoBanco(idDaCompra);
    expect(reenvio?.id).not.toBe(idDaCompra);
    expect(reenvio?.situacao).toBe('aguardando_aprovacao');
    expect(eventosDaFazenda().find(({ id }) => id === idDaCompra)?.situacao).toBe('rejeitado');
    await expect(pagina.getByText(`Quem aprova recusou: ${MOTIVO}`)).toHaveCount(0);
  });
});
