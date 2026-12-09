import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { PORTA_DA_PREVIA } from '../../vite.config';
import { FAZENDA_GRANDE } from '../../../../scripts/fazendaGrande.js';
import {
  adicionarAjustesDoAparelho,
  adicionarSemeador,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  semear,
} from '../campo/apoio';

const PREVIA = `http://localhost:${String(PORTA_DA_PREVIA)}`;
const LANCAMENTOS_DO_ENVIO = 500;
const LIMITE_DA_ABERTURA_EM_MS = 600_000;
const LIMITE_DO_ENVIO_EM_MS = 600_000;
const INTERVALO_DA_ESPERA = 500;

function consultar(sql: string): string {
  const container = `supabase_db_${process.env['CENTRAL_BANCO_PROJETO'] ?? 'sal-projeto-v1'}`;
  return execFileSync('docker', ['exec', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-tA', '-c', sql], {
    encoding: 'utf8',
  }).trim();
}

function eventosGravados(ids: ReadonlyArray<string>): number {
  if (ids.length === 0) return 0;
  const lista = ids.map((id) => `'${id}'`).join(',');
  return Number(consultar(`SELECT count(*) FROM central.evento WHERE id IN (${lista})`));
}

test.describe.configure({ mode: 'serial' });

test.describe('D-232 · D-990 · fazenda grande: primeira abertura e 500 lançamentos', () => {
  test('mede a primeira abertura em 3G e o envio de 500, sem falhar por meta', async ({ page, context }) => {
    await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
    await emularAparelhoDeEntrada(page);
    await page.getByLabel('E-mail').fill(FAZENDA_GRANDE.email);
    await page.getByLabel('Senha').fill(FAZENDA_GRANDE.senha);

    const inicioDaAbertura = performance.now();
    await page.getByRole('button', { name: 'Entrar' }).click();
    const preparar = page.getByRole('button', { name: 'Preparar para o campo' });
    const grade = page.getByRole('heading', { name: 'O que vai lançar?' });
    await expect(preparar.or(grade)).toBeVisible({ timeout: LIMITE_DA_ABERTURA_EM_MS });
    if (await preparar.isVisible()) await preparar.click();
    await expect(grade).toBeVisible({ timeout: LIMITE_DA_ABERTURA_EM_MS });
    const aberturaMs = performance.now() - inicioDaAbertura;

    await adicionarSemeador(page);
    await adicionarAjustesDoAparelho(page);
    await context.setOffline(true);
    const semeados = await semear(page, {
      fazendaId: FAZENDA_GRANDE.fazendaId,
      dia: diaNaFazenda(agoraDoProcesso()),
      quantidade: LANCAMENTOS_DO_ENVIO,
      inicio: 0,
    });
    expect(semeados.length).toBe(LANCAMENTOS_DO_ENVIO);

    const inicioDoEnvio = performance.now();
    await context.setOffline(false);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('online'));
    });
    await expect
      .poll(
        () =>
          page.evaluate(
            (fazendaId: string) => window.contarPendentesDoAparelho?.(fazendaId) ?? Promise.resolve(-1),
            FAZENDA_GRANDE.fazendaId,
          ),
        { timeout: LIMITE_DO_ENVIO_EM_MS, intervals: [INTERVALO_DA_ESPERA] },
      )
      .toBe(0);
    const envioMs = performance.now() - inicioDoEnvio;
    const gravados = eventosGravados(semeados);

    const raiz = join(process.cwd(), '..', '..');
    mkdirSync(join(raiz, 'medicoes'), { recursive: true });
    writeFileSync(
      join(raiz, 'medicoes', 'fazenda-grande-aparelho.json'),
      `${JSON.stringify(
        {
          fazendaId: FAZENDA_GRANDE.fazendaId,
          aberturaMs: Math.round(aberturaMs),
          envio500Ms: Math.round(envioMs),
          lancamentos: LANCAMENTOS_DO_ENVIO,
          eventosGravados: gravados,
        },
        null,
        2,
      )}\n`,
    );

    expect(gravados).toBe(LANCAMENTOS_DO_ENVIO);
  });
});
