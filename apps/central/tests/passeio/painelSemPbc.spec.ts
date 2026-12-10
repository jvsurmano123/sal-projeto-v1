import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';

const SERRA = '5eed0003-0000-4000-8000-000000000001';
const SEM_PBC = 'gerente-sem-pbc@serradourada.test';
const COM_PBC = 'gerente@serradourada.test';

const TELAS = [
  { trecho: 'nutricao', rotulo: 'Nutrição e suplementos', titulo: 'Nutrição e suplementos' },
  { trecho: 'plano-tatico', rotulo: 'Plano Tático', titulo: 'Plano Tático' },
  { trecho: 'distribuicoes', rotulo: 'Histórico de distribuições', titulo: 'Histórico de distribuições' },
] as const;

const TITULO_DO_PORTAO = 'O PBC e as entregas não estão liberados';

async function aceitarOTermo(pagina: Page) {
  await pagina.getByRole('checkbox', { name: /Li e aceito o termo/ }).check();
  await pagina.getByRole('button', { name: 'Aceitar e continuar' }).click();
}

async function entrarComo(pagina: Page, email: string) {
  await pagina.goto('/');
  await entrar(pagina, email, SENHA_LOCAL_DO_SEED);
  await expect(pagina.getByRole('heading', { name: 'Entrar na Central' })).toBeHidden({ timeout: 15_000 });
  for (let passo = 0; passo < 6; passo += 1) {
    const antesDeComecar = pagina.getByRole('heading', { name: 'Antes de começar' });
    const segundoFator = pagina
      .getByRole('heading', { name: 'Ligar o app autenticador' })
      .or(pagina.getByRole('heading', { name: 'Segunda confirmação' }));
    if (await antesDeComecar.isVisible()) {
      await aceitarOTermo(pagina);
      await expect(antesDeComecar).toBeHidden({ timeout: 15_000 });
      continue;
    }
    if (await segundoFator.isVisible()) {
      await passarPelaSegundaConfirmacao(pagina, email);
      await expect(segundoFator).toBeHidden({ timeout: 15_000 });
      continue;
    }
    await antesDeComecar
      .or(segundoFator)
      .first()
      .waitFor({ state: 'visible', timeout: 2_000 })
      .catch(() => undefined);
    if (!(await antesDeComecar.isVisible()) && !(await segundoFator.isVisible())) return;
  }
}

test('B6.1.3 · gerente com ver_pbc desligado não vê as telas do plano no menu nem no atalho', async ({ page }) => {
  await entrarComo(page, SEM_PBC);
  await page.goto(`/fazenda/${SERRA}/rebanho`);
  const menu = page.getByRole('navigation', { name: 'Navegação principal' });

  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Rebanho' })).toBeVisible();
  for (const tela of TELAS) {
    await expect(menu.getByRole('link', { name: tela.rotulo })).toHaveCount(0);
  }
  await expect(menu.getByRole('link', { name: /metas/i })).toHaveCount(0);
  await expect(menu.getByRole('link', { name: /proje/i })).toHaveCount(0);
});

test('B6.1.3 · gerente com ver_pbc desligado vê o sem permissão no link direto de cada tela', async ({ page }) => {
  await entrarComo(page, SEM_PBC);

  for (const tela of TELAS) {
    await page.goto(`/fazenda/${SERRA}/${tela.trecho}`);
    await expect(page.getByRole('heading', { name: TITULO_DO_PORTAO })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: tela.titulo })).toHaveCount(0);
  }

  for (const trecho of ['metas', 'projecao-de-rebanho', 'projecao-de-insumos']) {
    await page.goto(`/fazendas/${SERRA}/${trecho}`);
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /^(Metas|Projeção)/ })).toHaveCount(0);
  }
});

test('B6.1.3 · gerente com ver_pbc ligado vê as telas no menu e abre o plano', async ({ page }) => {
  await entrarComo(page, COM_PBC);
  await page.goto(`/fazenda/${SERRA}/rebanho`);
  const menu = page.getByRole('navigation', { name: 'Navegação principal' });

  for (const tela of TELAS) {
    await expect(menu.getByRole('link', { name: tela.rotulo })).toBeVisible();
    await page.goto(`/fazenda/${SERRA}/${tela.trecho}`);
    await expect(page.getByRole('heading', { name: tela.titulo })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: TITULO_DO_PORTAO })).toHaveCount(0);
  }
});
