import { join } from 'node:path';
import { expect, type BrowserContext, type Page } from '@playwright/test';
import { PORTA_DA_PREVIA } from '../../vite.config';
import { FAZENDA_ID, consultar, faixaDoCampo } from './apoio';
import type { AparelhoLido } from './tiposDoLeitor';

export const PREVIA = `http://localhost:${String(PORTA_DA_PREVIA)}`;
export const BASE_DO_CAMPO = `${PREVIA}/campo/${FAZENDA_ID}`;
export const ROTA_DOS_LANCAMENTOS = '**/functions/v1/registrar-eventos';
export const ROTA_DAS_FOTOS = '**/functions/v1/guardar-foto';
export const ROTA_DO_REGISTRO = '**/functions/v1/registrar-aparelho';
export const CAMINHO_DO_LEITOR = join(process.cwd(), 'tests', 'campo', 'leitorDoAparelho.js');

const ID_NO_CORPO = /"id":"([0-9a-f-]{36})"/g;
const INTERVALO_DA_INSISTENCIA = 2000;
const LIMITE_DA_INSISTENCIA_EM_MS = 120_000;

export type Avaliacao = { readonly pastoId: string; readonly alturaCm: number; readonly foto: string };

export type RespostaPerdida = {
  readonly remessas: ReadonlyArray<ReadonlyArray<string>>;
  readonly statusPerdidos: ReadonlyArray<number>;
};

export type ServidorLido = { readonly lancamentos: ReadonlyArray<string>; readonly fotos: ReadonlyArray<string> };

export async function lerAparelho(page: Page): Promise<AparelhoLido> {
  const lido = await page.evaluate(() => window.lerAparelhoDoCampo?.() ?? Promise.resolve(null));
  if (lido === null) throw new Error('o leitor do aparelho não foi carregado na página');
  return lido;
}

export async function desenharFotos(page: Page, quantidade: number): Promise<ReadonlyArray<string>> {
  const fotos = await page.evaluate((total: number) => window.desenharFotosDeTeste?.(total) ?? [], quantidade);
  expect(fotos, 'não desenhou as fotos de teste').toHaveLength(quantidade);
  return fotos;
}

export async function abrirAvaliacaoDePasto(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Pasto', exact: true }).click();
  await page.getByRole('link', { name: /Avaliação de pasto/ }).click();
  await expect(page.getByRole('button', { name: 'Escolha o pasto' })).toBeVisible();
}

export async function avaliarPasto(page: Page, { pastoId, alturaCm, foto }: Avaliacao): Promise<void> {
  await page.getByRole('combobox', { name: 'Pasto', exact: true }).selectOption(pastoId);
  await page.getByLabel('Altura', { exact: true }).fill(String(alturaCm));
  const fotos = page.getByRole('region', { name: 'Fotos com localização' });
  await fotos.locator('input[type="file"]').setInputFiles({
    name: `pasto-${String(alturaCm)}.jpg`,
    mimeType: 'image/jpeg',
    buffer: Buffer.from(foto, 'base64'),
  });
  await expect(fotos.getByText('Foto pronta')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar avaliação' }).click();
  await expect(page.getByRole('button', { name: 'Avaliação salva' })).toBeVisible();
}

export async function esperarGuardadosSemSinal(page: Page, quantidade: number): Promise<void> {
  const total = String(quantidade);
  const fotos = quantidade === 1 ? 'foto' : 'fotos';
  const texto = new RegExp(`Sem sinal · ${total} no aparelho\\s*${total} ${fotos} no Wi-Fi`);
  await expect(faixaDoCampo(page, texto)).toBeVisible({ timeout: 60_000 });
}

function idsDoCorpo(corpo: string | null): ReadonlyArray<string> {
  return [...(corpo ?? '').matchAll(ID_NO_CORPO)].flatMap(([, id]) => (id === undefined ? [] : [id]));
}

export async function perderResposta(
  context: BrowserContext,
  { rota, noEnvio }: { readonly rota: string; readonly noEnvio: number },
): Promise<RespostaPerdida> {
  const remessas: ReadonlyArray<string>[] = [];
  const statusPerdidos: number[] = [];
  await context.route(rota, async (chamada) => {
    const pedido = chamada.request();
    if (pedido.method() !== 'POST') {
      await chamada.continue();
      return;
    }
    remessas.push(idsDoCorpo(pedido.postData()));
    if (remessas.length !== noEnvio) {
      await chamada.continue();
      return;
    }
    const resposta = await chamada.fetch();
    await context.setOffline(true);
    await chamada.abort('internetdisconnected');
    statusPerdidos.push(resposta.status());
  });
  return { remessas, statusPerdidos };
}

export function conferirReenvio({ remessas, statusPerdidos }: RespostaPerdida, noEnvio: number): void {
  const perdidos = remessas[noEnvio - 1] ?? [];
  const reenviados = new Set(remessas.slice(noEnvio).flat());
  expect(statusPerdidos, 'o servidor precisa ter gravado antes da queda').toEqual([200]);
  expect(perdidos.length, 'o envio perdido precisa ter conteúdo').toBeGreaterThan(0);
  expect(
    perdidos.filter((id) => !reenviados.has(id)),
    'o que ficou sem resposta sobe de novo com o mesmo id',
  ).toEqual([]);
}

export async function insistirAte(page: Page, ler: () => unknown, esperado: unknown): Promise<void> {
  await expect
    .poll(
      async () => {
        await page.evaluate(() => {
          window.dispatchEvent(new Event('online'));
        });
        return ler();
      },
      { timeout: LIMITE_DA_INSISTENCIA_EM_MS, intervals: [INTERVALO_DA_INSISTENCIA] },
    )
    .toEqual(esperado);
}

export async function contarNoAparelho(page: Page) {
  const { itens, fotos } = await lerAparelho(page);
  return {
    aceitos: itens.filter(({ situacao }) => situacao === 'aceito').length,
    recusados: itens.filter(({ situacao }) => situacao === 'recusado').length,
    aguardando: itens.filter(({ situacao }) => situacao === 'aguardando_envio').length,
    fotosEnviadas: fotos.filter(({ situacao }) => situacao === 'enviada').length,
  };
}

function linhas(sentenca: string): ReadonlyArray<string> {
  const saida = consultar(sentenca);
  return saida === '' ? [] : saida.split('\n').sort();
}

function entreAspas(ids: ReadonlyArray<string>): string {
  return ids.map((id) => `'${id}'`).join(',');
}

export function lerServidor(ids: ReadonlyArray<string>): ServidorLido {
  const lista = entreAspas(ids);
  return {
    lancamentos: linhas(
      `SELECT id, autor_id, situacao, payload->>'alturaCm' FROM central.evento WHERE fazenda_id = '${FAZENDA_ID}' AND id IN (${lista})`,
    ),
    fotos: linhas(`SELECT id, evento_id, bytes FROM central.evento_foto WHERE evento_id IN (${lista})`),
  };
}

export function arquivosNoServidor(ids: ReadonlyArray<string>): ReadonlyArray<string> {
  return linhas(
    `SELECT name FROM storage.objects WHERE bucket_id = 'campo-fotos' AND split_part(name, '/', 2) IN (${entreAspas(ids)})`,
  );
}
