import { expect, type Page } from '@playwright/test';
import { codigoDoAutenticador } from './codigoDoAutenticador';

const segredos = new Map<string, string>();

function codigoDeAgora(chave: string): string {
  return codigoDoAutenticador(chave, Math.round(performance.timeOrigin + performance.now()));
}
const codigosDeReserva = new Map<string, ReadonlyArray<string>>();

export async function entrar(pagina: Page, email: string, senha: string) {
  await pagina.getByLabel('E-mail').fill(email);
  await pagina.getByLabel('Senha').fill(senha);
  await pagina.getByRole('button', { name: 'Entrar' }).click();
}

export async function ligarOAutenticador(pagina: Page, email: string) {
  await expect(pagina.getByRole('heading', { name: 'Ligar o app autenticador' })).toBeVisible();
  await expect(pagina.getByRole('img', { name: /QR code para ligar o app autenticador/ })).toBeVisible();
  const chave =
    (await pagina.getByText('Não consegue ler? Digite esta chave no app:').locator('span').textContent()) ?? '';
  segredos.set(email, chave);
  await pagina.getByLabel('Código de 6 números que aparece no app').fill(codigoDeAgora(chave));
  await pagina.getByRole('button', { name: 'Confirmar' }).click();
  const lista = pagina.getByRole('list', { name: 'Códigos de reserva' }).getByRole('listitem');
  await expect(lista).toHaveCount(8);
  codigosDeReserva.set(email, await lista.allTextContents());
  await pagina.getByRole('button', { name: 'Já guardei os códigos' }).click();
}

export async function digitarOCodigoDoApp(pagina: Page, email: string) {
  const chave = segredos.get(email);
  if (chave === undefined) throw new Error(`O app autenticador de ${email} não foi ligado neste e2e.`);
  await expect(pagina.getByRole('heading', { name: 'Segunda confirmação' })).toBeVisible();
  await pagina.getByLabel('Código do app autenticador').fill(codigoDeAgora(chave));
  await pagina.getByRole('button', { name: 'Confirmar' }).click();
}

export async function passarPelaSegundaConfirmacao(pagina: Page, email: string) {
  if (segredos.has(email)) {
    await digitarOCodigoDoApp(pagina, email);
    return;
  }
  await ligarOAutenticador(pagina, email);
}

export function umCodigoDeReserva(email: string, posicao: number): string {
  const codigo = codigosDeReserva.get(email)?.[posicao];
  if (codigo === undefined) throw new Error(`Não há código de reserva guardado para ${email}.`);
  return codigo;
}
