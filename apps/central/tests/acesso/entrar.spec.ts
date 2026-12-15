import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, passarPelaSegundaConfirmacao } from './passos';

async function vencerASessao(pagina: Page) {
  await pagina.evaluate(() => {
    const chave = Object.keys(localStorage).find((nome) => nome.startsWith('sb-') && nome.endsWith('-auth-token'));
    if (chave === undefined) throw new Error('Sessão do Supabase não encontrada no aparelho.');
    const sessao: unknown = JSON.parse(localStorage.getItem(chave) ?? '{}');
    localStorage.setItem(
      chave,
      JSON.stringify({ ...(typeof sessao === 'object' ? sessao : {}), expires_at: 1, refresh_token: 'vencido' }),
    );
  });
}

test.describe.configure({ mode: 'serial' });

test.describe('D-832 · D-910 · D-740 · T-002 · T-004 · T-009 · entrar na Central com o Supabase local semeado', () => {
  test('o consultor entra com o e-mail e a senha do app atual e Sair encerra a sessão', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();

    await entrar(page, 'consultor@maxima.test', SENHA_LOCAL_DO_SEED);
    await passarPelaSegundaConfirmacao(page, 'consultor@maxima.test');
    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toBeVisible();

    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Entrar na Central' })).toBeVisible();
  });

  test('a diretoria técnica também entra', async ({ page }) => {
    await page.goto('/');
    await entrar(page, 'diretoria-tecnica@maxima.test', SENHA_LOCAL_DO_SEED);
    await passarPelaSegundaConfirmacao(page, 'diretoria-tecnica@maxima.test');

    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toBeVisible();
  });

  test('senha errada mostra o erro e não entra', async ({ page }) => {
    await page.goto('/');
    await entrar(page, 'consultor@maxima.test', 'senha-errada');

    await expect(page.getByRole('alert')).toContainText('Usuário, e-mail ou senha errados');
  });

  test('o admin da fazenda, sem papel na equipe Máxima, vê que o acesso é pelo app atual', async ({ page }) => {
    await page.goto('/');
    await entrar(page, 'admin@serradourada.test', SENHA_LOCAL_DO_SEED);

    await expect(page.getByRole('heading', { name: 'Seu acesso é pelo app atual' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir o app atual' })).toHaveAttribute(
      'href',
      'http://localhost:5173/',
    );
  });

  test('sessão expirada leva ao T-009 e, depois de entrar, volta para a mesma página', async ({ page }) => {
    await page.goto('/');
    await entrar(page, 'consultor@maxima.test', SENHA_LOCAL_DO_SEED);
    await passarPelaSegundaConfirmacao(page, 'consultor@maxima.test');
    await expect(page.getByRole('heading', { name: 'Central Máxima' })).toBeVisible();
    await page.goto('/fazendas/serra-dourada?aba=pan');
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();

    await vencerASessao(page);
    await page.reload();

    await expect(page.getByRole('heading', { name: 'Precisamos confirmar que é você' })).toBeVisible();
    await entrar(page, 'consultor@maxima.test', SENHA_LOCAL_DO_SEED);
    await passarPelaSegundaConfirmacao(page, 'consultor@maxima.test');
    await expect(page).toHaveURL(/\/fazendas\/serra-dourada\?aba=pan$/);
  });
});
