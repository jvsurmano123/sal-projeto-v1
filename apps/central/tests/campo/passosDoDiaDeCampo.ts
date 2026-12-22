import { expect, type BrowserContext, type Page } from '@playwright/test';
import {
  FAZENDA_ID,
  consultar,
  entrarNoCampo,
  esperarTudoEnviado,
  eventosNovos,
  exigirUnicos,
  faixaDoCampo,
} from './apoio';
import {
  BASE_DO_CAMPO,
  PREVIA,
  ROTA_DAS_FOTOS,
  ROTA_DOS_LANCAMENTOS,
  ROTA_DO_REGISTRO,
  abrirAvaliacaoDePasto,
  avaliarPasto,
  conferirReenvio,
  contarNoAparelho,
  desenharFotos,
  esperarGuardadosSemSinal,
  insistirAte,
  lerAparelho,
  lerServidor,
  perderResposta,
  type RespostaPerdida,
} from './apoioDoDiaDeCampo';
import type { AparelhoLido } from './tiposDoLeitor';

const VALDIR = 'vaqueiro@serradourada.test';
const NOME_DO_VALDIR = 'Valdir Souza Campos';
const JOAQUIM = 'capataz@serradourada.test';
const RETIRO_DA_SEDE = '5eed0006-0000-4000-8000-000000000001';
const RETIRO_DA_MATA = '5eed0006-0000-4000-8000-000000000002';
const PASTO_DA_SEDE = 6;
const PRIMEIRO_PASTO_DA_MATA = 9;
const PASTOS_DA_MATA = 8;

const DO_JOAQUIM = 46;
export const TOTAL = DO_JOAQUIM + 1;
const NA_SEDE = 5;
const ANTES_DE_FECHAR = 23;
const ALTURA_DO_VALDIR = 60;
const ALTURA_CORRIGIDA = 65;
const ALTURA_DA_PRIMEIRA = 11;
const LOTE_PERDIDO = 2;
const FOTO_PERDIDA = 6;
export const MINUTOS = 60_000;

const RETIROS_DO_JOAQUIM = {
  so_a_mata: [RETIRO_DA_MATA],
  mata_e_sede: [RETIRO_DA_MATA, RETIRO_DA_SEDE],
} as const;

export function darRetirosAoJoaquim(quais: keyof typeof RETIROS_DO_JOAQUIM): void {
  consultar(
    `UPDATE central.usuario_fazenda SET retiros = '{${RETIROS_DO_JOAQUIM[quais].join(',')}}'::uuid[] WHERE fazenda_id = '${FAZENDA_ID}' AND usuario_id = (SELECT id FROM central.usuario WHERE email = '${JOAQUIM}')`,
  );
}

function pasto(numero: number): string {
  return `5eed0007-0000-4000-8000-${String(numero).padStart(12, '0')}`;
}

function pastoDaVez(vez: number): string {
  return pasto(vez === NA_SEDE ? PASTO_DA_SEDE : PRIMEIRO_PASTO_DA_MATA + (vez % PASTOS_DA_MATA));
}

function alturaDaVez(vez: number): number {
  return ALTURA_DA_PRIMEIRA + vez - 1;
}

export function alturasEsperadas(): ReadonlyArray<number> {
  const vezes = Array.from({ length: DO_JOAQUIM }, (_, posicao) => posicao + 1);
  return [ALTURA_DO_VALDIR, ...vezes.map((vez) => (vez === NA_SEDE ? ALTURA_CORRIGIDA : alturaDaVez(vez)))];
}

export function idsDaFila({ itens }: AparelhoLido): ReadonlyArray<string> {
  return itens.map(({ id }) => id).sort();
}

async function sairPeloMenu(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/entrar/, { timeout: MINUTOS });
}

async function deixarLancamentoDoValdir(page: Page, foto: string): Promise<void> {
  await abrirAvaliacaoDePasto(page);
  await page.context().setOffline(true);
  await avaliarPasto(page, { pastoId: pasto(PRIMEIRO_PASTO_DA_MATA), alturaCm: ALTURA_DO_VALDIR, foto });
  await esperarGuardadosSemSinal(page, 1);
  await page.context().setOffline(false);
  await page.goto(`${BASE_DO_CAMPO}/menu`);
  await expect(page.getByText('Você tem 1 lançamento não enviado e 1 foto não enviada.')).toBeVisible();
  await sairPeloMenu(page);
}

async function abrirSemSinal(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(BASE_DO_CAMPO);
  await expect(page.getByRole('heading', { name: 'O que vai lançar?' })).toBeVisible({ timeout: 2 * MINUTOS });
  await expect(faixaDoCampo(page, /Sem sinal/)).toBeVisible();
  return page;
}

type Turno = { readonly fotos: ReadonlyArray<string>; readonly da: number; readonly ate: number };

async function lancarTurno(page: Page, { fotos, da, ate }: Turno): Promise<void> {
  await abrirAvaliacaoDePasto(page);
  for (let vez = da; vez <= ate; vez += 1) {
    await avaliarPasto(page, { pastoId: pastoDaVez(vez), alturaCm: alturaDaVez(vez), foto: fotos[vez] ?? '' });
    await esperarGuardadosSemSinal(page, vez);
  }
}

async function conferirPendenciasDepoisDaQueda(page: Page): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/pendencias`);
  const meus = page.getByRole('list', { name: 'Lançamentos deste aparelho' });
  await expect(meus.getByText('Esse retiro não é seu. Descarte e peça ao gerente.')).toBeVisible({ timeout: MINUTOS });
  const doValdir = page.getByRole('region', { name: `Lançamentos de ${NOME_DO_VALDIR}` });
  await expect(doValdir).toContainText(
    `1 lançamento de ${NOME_DO_VALDIR} só sobe quando ${NOME_DO_VALDIR} entrar neste aparelho`,
  );
}

async function corrigirRecusado(page: Page): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/pendencias`);
  await page.getByRole('link', { name: 'Corrigir' }).click();
  await expect(page.getByRole('heading', { name: 'Corrigir lançamento' })).toBeVisible();
  await page.getByLabel('Altura do capim').fill(String(ALTURA_CORRIGIDA));
  await page.getByRole('button', { name: 'Salvar correção' }).click();
  await expect(page.getByRole('heading', { name: 'Pendências de envio' })).toBeVisible();
}

export type DiaDeCampo = { readonly context: BrowserContext; readonly antes: ReadonlySet<string> };
export type AparelhoAberto = { readonly page: Page; readonly guardados: AparelhoLido };

export async function trocarDePessoaNoAparelho(page: Page, { context }: DiaDeCampo): Promise<ReadonlyArray<string>> {
  await context.route(ROTA_DOS_LANCAMENTOS, (rota) => rota.abort('internetdisconnected'));
  await context.route(ROTA_DO_REGISTRO, (rota) => rota.abort('internetdisconnected'));
  await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
  await entrarNoCampo(page, VALDIR);
  const fotos = await desenharFotos(page, TOTAL);
  await deixarLancamentoDoValdir(page, fotos[0] ?? '');
  await context.unroute(ROTA_DO_REGISTRO);
  await entrarNoCampo(page, JOAQUIM);
  const aviso = new RegExp(`Há 1 lançamento de ${NOME_DO_VALDIR} aguardando envio`);
  await expect(faixaDoCampo(page, aviso)).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.close();
  return fotos;
}

export async function trabalharSemSinal(
  { context, antes }: DiaDeCampo,
  fotos: ReadonlyArray<string>,
): Promise<AparelhoAberto> {
  await context.setOffline(true);
  await context.unroute(ROTA_DOS_LANCAMENTOS);
  const manha = await abrirSemSinal(context);
  await lancarTurno(manha, { fotos, da: 1, ate: ANTES_DE_FECHAR });
  await manha.close();
  const tarde = await abrirSemSinal(context);
  await esperarGuardadosSemSinal(tarde, ANTES_DE_FECHAR);
  await lancarTurno(tarde, { fotos, da: ANTES_DE_FECHAR + 1, ate: DO_JOAQUIM });
  const guardados = await lerAparelho(tarde);
  expect(guardados.itens).toHaveLength(TOTAL);
  expect(guardados.fotos).toHaveLength(TOTAL);
  expect(eventosNovos(antes), 'sem sinal, nada chega ao servidor').toHaveLength(0);
  return { page: tarde, guardados };
}

export async function cairNoSegundoLote({ context, antes }: DiaDeCampo, page: Page): Promise<RespostaPerdida> {
  darRetirosAoJoaquim('so_a_mata');
  const perdidos = await perderResposta(context, { rota: ROTA_DOS_LANCAMENTOS, noEnvio: LOTE_PERDIDO });
  await context.setOffline(false);
  await insistirAte(page, () => perdidos.statusPerdidos.length, 1);
  exigirUnicos(eventosNovos(antes), TOTAL - 2);
  const parcial = await contarNoAparelho(page);
  expect(parcial.recusados).toBe(1);
  expect(parcial.aceitos, 'o aparelho ainda não sabe de tudo que o servidor gravou').toBeLessThan(TOTAL - 2);
  expect(parcial.aceitos + parcial.aguardando).toBe(TOTAL - 1);
  await conferirPendenciasDepoisDaQueda(page);
  return perdidos;
}

export async function cairNaSextaFoto(
  { context }: DiaDeCampo,
  { page, guardados }: AparelhoAberto,
): Promise<RespostaPerdida> {
  const perdidas = await perderResposta(context, { rota: ROTA_DAS_FOTOS, noEnvio: FOTO_PERDIDA });
  await context.setOffline(false);
  await insistirAte(page, () => perdidas.statusPerdidos.length, 1);
  expect(lerServidor(idsDaFila(guardados)).fotos).toHaveLength(FOTO_PERDIDA);
  expect((await contarNoAparelho(page)).fotosEnviadas).toBe(FOTO_PERDIDA - 1);
  return perdidas;
}

export type Quedas = { readonly lote: RespostaPerdida; readonly foto: RespostaPerdida };

export async function firmarOSinal({ context, antes }: DiaDeCampo, page: Page, quedas: Quedas): Promise<void> {
  await context.setOffline(false);
  await insistirAte(page, () => contarNoAparelho(page), {
    aceitos: TOTAL - 2,
    recusados: 1,
    aguardando: 1,
    fotosEnviadas: TOTAL - 2,
  });
  exigirUnicos(eventosNovos(antes), TOTAL - 2);
  conferirReenvio(quedas.lote, LOTE_PERDIDO);
  conferirReenvio(quedas.foto, FOTO_PERDIDA);
}

export async function corrigirEEnviar(page: Page): Promise<void> {
  darRetirosAoJoaquim('mata_e_sede');
  await corrigirRecusado(page);
  await insistirAte(page, () => contarNoAparelho(page), {
    aceitos: TOTAL - 1,
    recusados: 0,
    aguardando: 1,
    fotosEnviadas: TOTAL - 1,
  });
}

export async function devolverAoValdir(page: Page): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/menu`);
  await sairPeloMenu(page);
  await entrarNoCampo(page, VALDIR);
  await insistirAte(page, () => contarNoAparelho(page), {
    aceitos: TOTAL,
    recusados: 0,
    aguardando: 0,
    fotosEnviadas: TOTAL,
  });
  await esperarTudoEnviado(page);
}
