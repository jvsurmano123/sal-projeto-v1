import { expect, test, type Page } from '@playwright/test';
import {
  FAZENDA_ID,
  consultar,
  emularAparelhoDeEntrada,
  entrarNoCampo,
  eventosNovos,
  faixaDoCampo,
  idsDosEventos,
  eventosDaFazenda,
} from './apoio';
import { PREVIA } from './apoioDoDiaDeCampo';

const ANTONIO = 'suplementador@serradourada.test';
const NOME_DO_ANTONIO = 'Antônio Batista Neves';
const REGISTRAR_EVENTOS = '**/functions/v1/registrar-eventos';
const CALHA_DO_COCHO = 'a[href*="?lote="]';
const SUPLEMENTO_COM_SALDO = /Sal mineral/;

const doAntonio = `(SELECT id FROM central.usuario WHERE email = '${ANTONIO}')`;

function mudarVinculoDoAntonio(ativo: 'true' | 'false'): void {
  consultar(
    `UPDATE central.usuario_fazenda SET ativo = ${ativo} WHERE usuario_id = ${doAntonio} AND fazenda_id = '${FAZENDA_ID}'`,
  );
}

function desativarVinculoDoAntonio(): void {
  mudarVinculoDoAntonio('false');
}

function reativarVinculoDoAntonio(): void {
  mudarVinculoDoAntonio('true');
}

function paresDoAntonioDesde(instante: string): string {
  return consultar(
    `SELECT count(*) FROM central.aparelho_da_pessoa WHERE usuario_id = ${doAntonio} AND fazenda_id = '${FAZENDA_ID}' AND registrado_em >= '${instante}'`,
  );
}

async function lancarUmCocho(page: Page): Promise<void> {
  await page.goto(`${PREVIA}/campo/${FAZENDA_ID}/distribuicao`);
  await page.getByRole('button', { name: /Retiro do Brejão/ }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  const cocho = page.locator(CALHA_DO_COCHO).filter({ hasText: SUPLEMENTO_COM_SALDO }).first();
  await cocho.click();
  await expect(page.getByRole('heading', { name: 'Lançar distribuição' })).toBeVisible();
  await page.locator('#sacos-do-cocho').fill('1');
  await page.getByRole('button', { name: /^Salvar/ }).click();
  await expect(page).toHaveURL(new RegExp(`/campo/${FAZENDA_ID}/distribuicao$`));
}

test.use({ serviceWorkers: 'block' });

test.describe('C1.3.2 · D-956 · D-986 · a fila de quem foi desativado continua visível no aparelho', () => {
  test.afterEach(() => {
    reativarVinculoDoAntonio();
  });

  test('a próxima pessoa vê a fila do Antônio aguardando envio e, depois do envio, em revisão', async ({ page }) => {
    const inicio = consultar('SELECT now()::text');
    const antes = idsDosEventos(eventosDaFazenda());
    await emularAparelhoDeEntrada(page);
    await page.route(REGISTRAR_EVENTOS, (rota) => rota.abort('internetdisconnected'));

    await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
    await entrarNoCampo(page, ANTONIO);
    await expect.poll(() => Number(paresDoAntonioDesde(inicio)), { timeout: 60_000 }).toBeGreaterThan(0);
    await lancarUmCocho(page);
    await expect(faixaDoCampo(page, /1 no aparelho/)).toBeVisible({ timeout: 60_000 });

    await page.goto(`${PREVIA}/campo/${FAZENDA_ID}/menu`);
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/entrar/, { timeout: 60_000 });
    desativarVinculoDoAntonio();

    await entrarNoCampo(page, 'admin@serradourada.test');
    await expect(faixaDoCampo(page, new RegExp(`Há 1 lançamento de ${NOME_DO_ANTONIO} aguardando envio`))).toBeVisible({
      timeout: 60_000,
    });

    await page.unroute(REGISTRAR_EVENTOS);
    await page.goto(`${PREVIA}/campo/${FAZENDA_ID}/pendencias`);
    const secao = page.getByRole('region', { name: `Lançamentos de ${NOME_DO_ANTONIO}` });
    await expect(secao).toBeVisible({ timeout: 60_000 });
    await expect(secao).toContainText(`1 lançamento de ${NOME_DO_ANTONIO} foi para a revisão do dono ou do consultor`, {
      timeout: 180_000,
    });
    await expect(secao.getByText('Em revisão')).toBeVisible();
    await expect(secao.getByRole('button')).toHaveCount(0);
    await expect(secao.getByRole('link')).toHaveCount(0);

    await page.goto(`${PREVIA}/campo/${FAZENDA_ID}`);
    await expect(
      faixaDoCampo(page, new RegExp(`1 lançamento de ${NOME_DO_ANTONIO} foi para a revisão do dono ou do consultor`)),
    ).toBeVisible({ timeout: 60_000 });

    const novos = eventosNovos(antes);
    expect(novos).toHaveLength(1);
    expect(novos[0]?.situacao).toBe('em_revisao');
  });
});
