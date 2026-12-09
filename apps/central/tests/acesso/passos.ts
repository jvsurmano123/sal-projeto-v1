import { expect, type Page } from '@playwright/test';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { codigoDoAutenticador } from './codigoDoAutenticador';

const ARQUIVO_DOS_SEGREDOS =
  process.env['CENTRAL_CONTAS_TESTE'] ?? join(homedir(), '.config', 'central-teste', 'contas.json');

const SEGUNDOS_DA_CONFIRMACAO = 15;

function lerSegredos(): Map<string, string> {
  const lidos = new Map<string, string>();
  if (!existsSync(ARQUIVO_DOS_SEGREDOS)) return lidos;
  try {
    const conteudo: unknown = JSON.parse(readFileSync(ARQUIVO_DOS_SEGREDOS, 'utf8'));
    if (typeof conteudo !== 'object' || conteudo === null) return lidos;
    for (const [email, chave] of Object.entries(conteudo)) {
      if (typeof chave === 'string') lidos.set(email, chave);
    }
  } catch {
    return lidos;
  }
  return lidos;
}

const segredos = lerSegredos();

function guardarSegredos() {
  mkdirSync(dirname(ARQUIVO_DOS_SEGREDOS), { recursive: true });
  writeFileSync(ARQUIVO_DOS_SEGREDOS, JSON.stringify(Object.fromEntries(segredos), null, 2), { mode: 0o600 });
  chmodSync(ARQUIVO_DOS_SEGREDOS, 0o600);
}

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
  const ligar = pagina.getByRole('heading', { name: 'Ligar o app autenticador' });
  await expect(ligar).toBeVisible();
  await expect(pagina.getByRole('img', { name: /QR code para ligar o app autenticador/ })).toBeVisible();
  const chave =
    (await pagina.getByText('Não consegue ler? Digite esta chave no app:').locator('span').textContent()) ?? '';
  segredos.set(email, chave);
  guardarSegredos();
  await pagina.getByLabel('Código de 6 números que aparece no app').fill(codigoDeAgora(chave));
  await pagina.getByRole('button', { name: 'Confirmar' }).click();
  await expect(ligar).toBeHidden({ timeout: SEGUNDOS_DA_CONFIRMACAO * 1000 });
  const lista = pagina.getByRole('list', { name: 'Códigos de reserva' }).getByRole('listitem');
  await expect(lista).toHaveCount(8);
  codigosDeReserva.set(email, await lista.allTextContents());
  const guardar = pagina.getByRole('heading', { name: 'Guarde os códigos de reserva' });
  await pagina.getByRole('button', { name: 'Já guardei os códigos' }).click();
  await expect(guardar).toBeHidden({ timeout: SEGUNDOS_DA_CONFIRMACAO * 1000 });
}

export async function digitarOCodigoDoApp(pagina: Page, email: string) {
  const chave = segredos.get(email);
  if (chave === undefined) throw new Error(`O app autenticador de ${email} não foi ligado neste e2e.`);
  const confirmar = pagina.getByRole('heading', { name: 'Segunda confirmação' });
  await expect(confirmar).toBeVisible();
  await pagina.getByLabel('Código do app autenticador').fill(codigoDeAgora(chave));
  await pagina.getByRole('button', { name: 'Confirmar' }).click();
  await expect(confirmar).toBeHidden({ timeout: SEGUNDOS_DA_CONFIRMACAO * 1000 });
}

export async function passarPelaSegundaConfirmacao(pagina: Page, email: string) {
  const ligar = pagina.getByRole('heading', { name: 'Ligar o app autenticador' });
  const confirmar = pagina.getByRole('heading', { name: 'Segunda confirmação' });
  await expect(ligar.or(confirmar)).toBeVisible();
  if (await ligar.isVisible()) {
    await ligarOAutenticador(pagina, email);
    return;
  }
  if (!segredos.has(email)) {
    throw new Error(
      `O app autenticador de ${email} já está ligado no banco, mas o segredo não está em ${ARQUIVO_DOS_SEGREDOS}. Re-semeie o banco ou rode o e2e de acesso antes.`,
    );
  }
  await digitarOCodigoDoApp(pagina, email);
}

export function umCodigoDeReserva(email: string, posicao: number): string {
  const codigo = codigosDeReserva.get(email)?.[posicao];
  if (codigo === undefined) throw new Error(`Não há código de reserva guardado para ${email}.`);
  return codigo;
}

export async function aceitarTermoSeAparecer(pagina: Page) {
  const aceite = pagina.getByRole('checkbox', { name: /Li e aceito o termo de uso/ });
  await aceite.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined);
  if ((await aceite.count()) === 0) return;
  await aceite.check();
  await pagina.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(aceite).toHaveCount(0, { timeout: 20_000 });
}
