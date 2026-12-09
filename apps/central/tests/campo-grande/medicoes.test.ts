import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { PORTA_DA_PREVIA, PORTA_DE_DESENVOLVIMENTO } from '../../vite.config';
import { FAZENDA_GRANDE } from '../../../../scripts/fazendaGrande.js';
import {
  adicionarAjustesDoAparelho,
  adicionarSemeador,
  agoraDoProcesso,
  diaNaFazenda,
  emularAparelhoDeEntrada,
  semear,
} from '../campo/apoio';

const origemLocal = (porta: number) => 'http:' + '//' + 'localhost:' + String(porta);
const PREVIA = origemLocal(PORTA_DA_PREVIA);
const DESENVOLVIMENTO = origemLocal(PORTA_DE_DESENVOLVIMENTO);
const LANCAMENTOS_DO_ENVIO = 500;
const META_DO_ENVIO_EM_MS = 90_000;
const LIMITE_DA_ABERTURA_EM_MS = 600_000;
const LIMITE_DO_ENVIO_EM_MS = 600_000;
const INTERVALO_DA_ESPERA = 500;

type Transferencia = {
  readonly milissegundos: number;
  readonly bytes: number;
  readonly codificacao: string;
};

type AberturaMedida = {
  readonly aberturaMs: number;
  readonly transferencia: Transferencia | undefined;
  readonly corpoDoPacote: string | undefined;
};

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

async function desemularAparelho(page: Page): Promise<void> {
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Network.enable');
  await sessao.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await sessao.send('Emulation.setCPUThrottlingRate', { rate: 1 });
}

async function entrarNoCampoGrande(page: Page, base: string): Promise<void> {
  await page.goto(`${base}/entrar?voltar=%2Fcampo`);
  await page.getByLabel('E-mail').fill(FAZENDA_GRANDE.email);
  await page.getByLabel('Senha').fill(FAZENDA_GRANDE.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  const preparar = page.getByRole('button', { name: 'Preparar para o campo' });
  const grade = page.getByRole('heading', { name: 'O que vai lançar?' });
  await expect(preparar.or(grade)).toBeVisible({ timeout: LIMITE_DA_ABERTURA_EM_MS });
  if (await preparar.isVisible()) await preparar.click();
  await expect(grade).toBeVisible({ timeout: LIMITE_DA_ABERTURA_EM_MS });
}

async function medirAbertura(page: Page): Promise<AberturaMedida> {
  let transferencia: Transferencia | undefined;
  let corpoPromessa: Promise<Buffer> | undefined;
  page.on('response', (resposta) => {
    if (!resposta.url().includes('/rest/v1/rpc/pacote_do_campo')) return;
    corpoPromessa = resposta.body();
  });
  page.on('requestfinished', (requisicao) => {
    if (!requisicao.url().includes('/rest/v1/rpc/pacote_do_campo')) return;
    void requisicao.response().then(async (resposta) => {
      if (resposta === null) return;
      const cabecalhos = await resposta.allHeaders();
      const tempo = requisicao.timing();
      transferencia = {
        milissegundos: Math.max(0, tempo.responseEnd - tempo.requestStart),
        bytes: Number(cabecalhos['content-length'] ?? 0),
        codificacao: cabecalhos['content-encoding'] ?? 'identity',
      };
    });
  });

  await emularAparelhoDeEntrada(page);
  await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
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
  await expect.poll(() => transferencia !== undefined, { timeout: 15_000 }).toBe(true);
  const corpoDoPacote = corpoPromessa === undefined ? undefined : (await corpoPromessa).toString('utf8');
  return { aberturaMs, transferencia, corpoDoPacote };
}

test.describe.configure({ mode: 'serial' });

test.describe('D-232 · D-990 · fazenda grande: primeira abertura e 500 lançamentos', () => {
  test('mede a primeira abertura em 3G e o envio de 500', async ({ page, context }) => {
    const { aberturaMs, transferencia, corpoDoPacote } = await medirAbertura(page);
    const parcelas =
      corpoDoPacote === undefined
        ? { parseMs: 0, idbMs: 0 }
        : await page.evaluate(async (texto: string) => {
            const inicioDoParse = performance.now();
            const pacote: unknown = JSON.parse(texto);
            const parseMs = performance.now() - inicioDoParse;
            const banco = await new Promise<IDBDatabase>((resolver, rejeitar) => {
              const pedido = indexedDB.open('medicao-do-pacote', 1);
              pedido.onupgradeneeded = () => {
                pedido.result.createObjectStore('pacote');
              };
              pedido.onsuccess = () => {
                resolver(pedido.result);
              };
              pedido.onerror = () => {
                rejeitar(new Error(pedido.error?.message ?? 'falha ao abrir o IndexedDB'));
              };
            });
            const inicioDaGravacao = performance.now();
            await new Promise<void>((resolver, rejeitar) => {
              const transacao = banco.transaction('pacote', 'readwrite');
              transacao.objectStore('pacote').put(pacote, 'pacote');
              transacao.oncomplete = () => {
                resolver();
              };
              transacao.onerror = () => {
                rejeitar(new Error(transacao.error?.message ?? 'falha ao gravar no IndexedDB'));
              };
              transacao.onabort = () => {
                rejeitar(new Error(transacao.error?.message ?? 'falha ao gravar no IndexedDB'));
              };
            });
            const idbMs = performance.now() - inicioDaGravacao;
            banco.close();
            indexedDB.deleteDatabase('medicao-do-pacote');
            return { parseMs, idbMs };
          }, corpoDoPacote);
    const transferenciaMs = transferencia?.milissegundos ?? 0;
    const restoMs = Math.max(0, aberturaMs - transferenciaMs - parcelas.parseMs - parcelas.idbMs);

    await desemularAparelho(page);
    await entrarNoCampoGrande(page, DESENVOLVIMENTO);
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
          abertura: {
            totalMs: Math.round(aberturaMs),
            transferenciaMs: Math.round(transferenciaMs),
            parseMs: Math.round(parcelas.parseMs),
            idbMs: Math.round(parcelas.idbMs),
            restoMs: Math.round(restoMs),
            codificacao: transferencia?.codificacao ?? 'desconhecida',
            bytesNaRede: transferencia?.bytes ?? 0,
          },
          envio500Ms: Math.round(envioMs),
          lancamentos: LANCAMENTOS_DO_ENVIO,
          eventosGravados: gravados,
        },
        null,
        2,
      )}\n`,
    );

    expect(gravados).toBe(LANCAMENTOS_DO_ENVIO);
    expect(envioMs).toBeLessThanOrEqual(META_DO_ENVIO_EM_MS);
  });
});
