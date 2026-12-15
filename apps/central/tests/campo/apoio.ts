import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import type { DadosDoConflito, FatoDeTeste, SemeioDoCampo } from './tiposDoSemeador';

export const FAZENDA_ID = '5eed0003-0000-4000-8000-000000000001';
export const FUSO_DA_FAZENDA = 'America/Cuiaba';
export const CAMINHO_DO_SEMEADOR = join(process.cwd(), 'tests', 'campo', 'semeadorDoCampo.js');
export const CAMINHO_DOS_AJUSTES = join(process.cwd(), 'tests', 'campo', 'ajustesDoAparelho.js');

const CPUS_LENTAS = 4;
const LATENCIA_DO_3G_MS = 150;
const DESCARGA_DO_3G_BYTES_POR_SEGUNDO = 200_000;
const ENVIO_DO_3G_BYTES_POR_SEGUNDO = 93_750;
const MILISSEGUNDOS_POR_DIA = 86_400_000;

export type EventoNoBanco = {
  readonly id: string;
  readonly tipo: string;
  readonly diaFato: string;
  readonly situacao: string;
  readonly payloadVersao: number;
};

export type DiaDoCenario = { readonly dia: string; readonly instante: Date };

function containerDoBanco(): string {
  const projeto = process.env['CENTRAL_BANCO_PROJETO'] ?? 'sal-projeto-v1';
  return `supabase_db_${projeto}`;
}

export function consultar(sentenca: string): string {
  const argumentos = [
    'exec',
    containerDoBanco(),
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-tA',
    '-F',
    '|',
    '-c',
    sentenca,
  ];
  return execFileSync('docker', argumentos, { encoding: 'utf8' }).trim();
}

function linhaDoEvento(linha: string): EventoNoBanco | null {
  const [id, tipo, diaFato, situacao, payloadVersao] = linha.split('|');
  if (id === undefined || tipo === undefined || diaFato === undefined || situacao === undefined) return null;
  const versao = Number(payloadVersao);
  return { id, tipo, diaFato, situacao, payloadVersao: Number.isFinite(versao) ? versao : 0 };
}

export function eventosDaFazenda(): ReadonlyArray<EventoNoBanco> {
  const sentenca = `SELECT id, tipo, dia_fato::text, situacao, payload_versao FROM central.evento WHERE fazenda_id = '${FAZENDA_ID}' ORDER BY id`;
  const saida = consultar(sentenca);
  if (saida === '') return [];
  return saida.split('\n').flatMap((linha) => {
    const evento = linhaDoEvento(linha);
    return evento === null ? [] : [evento];
  });
}

export function motivoDaRevisaoNoBanco(eventoId: string): string {
  const sentenca = `SELECT motivo FROM central.evento_revisao WHERE evento_id = '${eventoId}'`;
  return consultar(sentenca);
}

export function idsDosEventos(eventos: ReadonlyArray<EventoNoBanco>): ReadonlySet<string> {
  return new Set(eventos.map(({ id }) => id));
}

export function eventosNovos(antes: ReadonlySet<string>): ReadonlyArray<EventoNoBanco> {
  return eventosDaFazenda().filter(({ id }) => !antes.has(id));
}

export function agoraDoProcesso(): Date {
  return new Date(performance.timeOrigin + performance.now());
}

export function diaNaFazenda(instante: Date): string {
  const formato = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_DA_FAZENDA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formato.format(instante);
}

export function diasAteHoje(quantidade: number): ReadonlyArray<DiaDoCenario> {
  const agora = agoraDoProcesso();
  return Array.from({ length: quantidade }, (_, posicao) => {
    const instante = new Date(agora.getTime() - (quantidade - 1 - posicao) * MILISSEGUNDOS_POR_DIA);
    const dia = diaNaFazenda(instante);
    const meioDia = Date.parse(`${dia}T12:00:00-04:00`);
    return { dia, instante: new Date(Math.min(agora.getTime(), meioDia)) };
  });
}

export async function emularAparelhoDeEntrada(page: Page, taxaDeCpu: number = CPUS_LENTAS): Promise<void> {
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Network.enable');
  await sessao.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: LATENCIA_DO_3G_MS,
    downloadThroughput: DESCARGA_DO_3G_BYTES_POR_SEGUNDO,
    uploadThroughput: ENVIO_DO_3G_BYTES_POR_SEGUNDO,
  });
  await sessao.send('Emulation.setCPUThrottlingRate', { rate: taxaDeCpu });
}

async function prepararSePreciso(page: Page): Promise<void> {
  const preparar = page.getByRole('button', { name: 'Preparar para o campo' });
  const grade = page.getByRole('heading', { name: 'O que vai lançar?' });
  await expect(preparar.or(grade)).toBeVisible({ timeout: 120_000 });
  if (await preparar.isVisible()) await preparar.click();
  await expect(grade).toBeVisible({ timeout: 180_000 });
}

export async function adicionarAjustesDoAparelho(page: Page): Promise<void> {
  await page.addScriptTag({ path: CAMINHO_DOS_AJUSTES });
}

export async function duplicarFila(page: Page, total: number): Promise<ReadonlyArray<string>> {
  const resultado = await page.evaluate(
    (quantidade: number) => window.duplicarFilaDoAparelho?.(quantidade) ?? Promise.resolve(null),
    total,
  );
  expect(resultado?.ok, 'não duplicou a fila do aparelho').toBe(true);
  return resultado?.ids ?? [];
}

export async function marcarPayloadAntigo(page: Page, id: string, versao: number): Promise<void> {
  const marcou = await page.evaluate(
    (pedido: { id: string; versao: number }) =>
      window.marcarPayloadAntigoNoAparelho?.(pedido.id, pedido.versao) ?? Promise.resolve(false),
    { id, versao },
  );
  expect(marcou, 'não marcou o payload antigo').toBe(true);
}

export async function atualizarServiceWorker(page: Page): Promise<void> {
  const caminho = join(process.cwd(), 'dist', 'sw.js');
  appendFileSync(caminho, `\nself.versaoDeTeste = ${String(Math.round(performance.now()))};\n`);
  const trocou = await page.evaluate(async () => {
    const registro = await navigator.serviceWorker.getRegistration();
    if (registro === undefined) return false;
    const anterior = registro.active;
    await registro.update();
    const espera = await new Promise<ServiceWorker | null>((resolver) => {
      let tentativas = 0;
      const verificar = () => {
        if (registro.waiting !== null) {
          resolver(registro.waiting);
          return;
        }
        tentativas += 1;
        if (tentativas > 120) {
          resolver(null);
          return;
        }
        setTimeout(verificar, 500);
      };
      verificar();
    });
    if (espera === null) return false;
    espera.postMessage({ type: 'SKIP_WAITING' });
    return new Promise<boolean>((resolver) => {
      let tentativas = 0;
      const verificar = () => {
        if (registro.active !== null && registro.active !== anterior) {
          resolver(true);
          return;
        }
        tentativas += 1;
        if (tentativas > 120) {
          resolver(false);
          return;
        }
        setTimeout(verificar, 500);
      };
      verificar();
    });
  });
  expect(trocou, 'o service worker novo não assumiu o controle').toBe(true);
  await page.reload();
}

export async function entrarNoCampo(page: Page, email: string): Promise<void> {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(SENHA_LOCAL_DO_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await prepararSePreciso(page);
}

export async function adicionarSemeador(page: Page): Promise<void> {
  await page.addScriptTag({ path: CAMINHO_DO_SEMEADOR });
  const preparado = await page.evaluate(() => window.prepararSemeadorDoCampo?.() ?? Promise.resolve(null));
  expect(preparado, 'o semeador não preparou o campo').not.toBeNull();
  expect(preparado?.ok, preparado?.motivo ?? 'sem motivo').toBe(true);
}

export async function semear(page: Page, opcoes: SemeioDoCampo): Promise<ReadonlyArray<string>> {
  const resultado = await page.evaluate(
    (pedido: SemeioDoCampo) => window.semearCampoDeTeste?.(pedido) ?? Promise.resolve(null),
    opcoes,
  );
  expect(resultado, 'o semeador não respondeu').not.toBeNull();
  expect(resultado?.ok, resultado?.motivo ?? 'sem motivo').toBe(true);
  return resultado?.ids ?? [];
}

export function faixaDoCampo(page: Page, texto: RegExp) {
  return page.getByRole('status').filter({ hasText: texto });
}

export async function esperarTudoEnviado(page: Page): Promise<void> {
  const faixa = faixaDoCampo(page, /Tudo enviado/);
  const jaEnviado = await faixa.isVisible();
  if (!jaEnviado) {
    await page.evaluate(() => {
      window.dispatchEvent(new Event('online'));
    });
  }
  await expect(faixa).toBeVisible({ timeout: 240_000 });
}

export async function lerDadosDoConflito(page: Page): Promise<DadosDoConflito> {
  const conflito = await page.evaluate(
    (fazendaId: string) => window.lerDadosDoConflito?.(fazendaId) ?? Promise.resolve(null),
    FAZENDA_ID,
  );
  if (conflito === null) throw new Error('não achei um lote com duas linhas para o conflito');
  return conflito;
}

export async function esperarFilaVazia(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          (fazendaId: string) => window.contarPendentesDoAparelho?.(fazendaId) ?? Promise.resolve(-1),
          FAZENDA_ID,
        ),
      { timeout: 240_000, intervals: [2000] },
    )
    .toBe(0);
}

export async function lancarFato(page: Page, dia: string, fato: FatoDeTeste): Promise<string> {
  const resultado = await page.evaluate(
    (pedido: { fazendaId: string; dia: string; fato: FatoDeTeste }) =>
      window.lancarFatoDeTeste?.(pedido) ?? Promise.resolve(null),
    { fazendaId: FAZENDA_ID, dia, fato },
  );
  expect(resultado?.ok, resultado?.motivo ?? 'sem motivo').toBe(true);
  const id = resultado?.ids[0];
  if (id === undefined) throw new Error('o fato de teste não gerou id');
  return id;
}

export function exigirUnicos(eventos: ReadonlyArray<EventoNoBanco>, quantidade: number): void {
  const ids = new Set(eventos.map(({ id }) => id));
  expect(eventos.length, 'nenhum lançamento pode sumir ou duplicar').toBe(quantidade);
  expect(ids.size, 'nenhum lançamento pode duplicar').toBe(quantidade);
}
