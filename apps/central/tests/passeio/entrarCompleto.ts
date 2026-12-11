import { expect, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';

async function aceitarOTermo(pagina: Page) {
  await pagina.getByRole('checkbox', { name: /Li e aceito o termo/ }).check();
  await pagina.getByRole('button', { name: 'Aceitar e continuar' }).click();
}

export async function entrarCompleto(pagina: Page, email: string) {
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
