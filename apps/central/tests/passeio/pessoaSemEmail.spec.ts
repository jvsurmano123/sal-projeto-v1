import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { entrarCompleto } from './entrarCompleto.ts';

const SERRA = '5eed0003-0000-4000-8000-000000000001';

function usuarioDoTeste(): string {
  return `vaqueiro${randomBytes(4).toString('hex')}`;
}

function senhaDoTeste(): string {
  return `Pasto-${randomBytes(12).toString('base64url')}`;
}

async function criarAPessoa(pagina: Page, usuario: string): Promise<string> {
  await entrarCompleto(pagina, 'admin@serradourada.test');
  await pagina.goto(`/fazenda/${SERRA}/equipe`);
  await pagina.getByLabel('Nome da pessoa sem e-mail').fill('Vaqueiro do Teste');
  await pagina.getByLabel('Nome de usuário (opcional)').fill(usuario);
  const cartao = pagina.locator('form').filter({ has: pagina.getByLabel('Nome da pessoa sem e-mail') });
  await cartao.getByLabel('Papel').selectOption('vaqueiro');
  await pagina.getByRole('button', { name: 'Criar pessoa sem e-mail' }).click();
  const bloco = pagina.getByRole('status').filter({ hasText: 'código provisório' });
  await expect(bloco).toContainText(`Usuário ${usuario}`);
  const whatsapp = bloco.getByRole('link', { name: 'Enviar pelo WhatsApp' });
  const codigo = (await bloco.locator('.tabular-nums').textContent())?.trim() ?? '';
  expect(codigo).toMatch(/^\d{6}$/);
  expect(await whatsapp.getAttribute('href')).not.toContain(codigo);
  await bloco.getByRole('button', { name: 'Já entreguei o código' }).click();
  await expect(pagina.getByText(codigo)).toBeHidden();
  return codigo;
}

async function aceitarOTermoSeAparecer(pagina: Page) {
  const termo = pagina.getByRole('heading', { name: 'Antes de começar' });
  if (!(await termo.isVisible().catch(() => false))) return;
  await pagina.getByRole('checkbox', { name: /Li e aceito o termo/ }).check();
  await pagina.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(termo).toBeHidden({ timeout: 15_000 });
}

test('B3 · D-986 · D-1001 · o dono cria a pessoa sem e-mail, ela entra com o código, cria a senha e chega ao campo', async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  const usuario = usuarioDoTeste();
  const codigo = await criarAPessoa(page, usuario);

  const contexto = await browser.newContext();
  const celular = await contexto.newPage();
  await celular.goto('/');
  await celular.getByLabel('E-mail ou usuário').fill(usuario);
  await celular.getByLabel('Senha', { exact: true }).fill(codigo);
  await celular.getByRole('button', { name: 'Entrar' }).click();

  await expect(celular.getByRole('heading', { name: 'Crie sua senha' })).toBeVisible({ timeout: 15_000 });
  expect(celular.url()).not.toContain(codigo);
  const senha = senhaDoTeste();
  await celular.getByLabel('Senha nova').fill(senha);
  await celular.getByLabel('Repita a senha').fill(senha);
  await celular.getByRole('button', { name: 'Criar a senha e entrar' }).click();
  await expect(celular.getByRole('heading', { name: 'Crie sua senha' })).toBeHidden({ timeout: 15_000 });

  await aceitarOTermoSeAparecer(celular);
  await celular.goto(`/campo/${SERRA}`);
  await aceitarOTermoSeAparecer(celular);
  await expect(celular.getByRole('heading', { name: 'O que vai lançar?' })).toBeVisible({ timeout: 30_000 });
  await expect(celular.getByRole('heading', { name: 'Entrar na Central' })).toBeHidden();
  await contexto.close();
});
