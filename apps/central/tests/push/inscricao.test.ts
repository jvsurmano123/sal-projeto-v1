import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { entrarCompleto } from '../passeio/entrarCompleto';

const EMAIL = 'admin@serradourada.test';
const FAZENDA_ID = '5eed0003-0000-4000-8000-000000000001';
const CAMINHO_DO_SERVICO_FALSO = join(process.cwd(), 'tests', 'push', 'servicoDePushFalso.js');

type InscricaoFalsa = { readonly endpoint: string; readonly p256dh: string; readonly auth: string };

function consultar(sentenca: string): string {
  const projeto = process.env['CENTRAL_BANCO_PROJETO'] ?? 'sal-projeto-v1';
  return execFileSync(
    'docker',
    ['exec', `supabase_db_${projeto}`, 'psql', '-U', 'postgres', '-d', 'postgres', '-tA', '-c', sentenca],
    { encoding: 'utf8' },
  ).trim();
}

function inscricoesDaPessoa(endpoint: string): number {
  return Number(
    consultar(
      `SELECT count(*) FROM central.inscricao_de_push i JOIN central.usuario u ON u.id = i.usuario_id WHERE u.email = '${EMAIL}' AND i.endpoint = '${endpoint}'`,
    ),
  );
}

function inscricaoFalsa(): InscricaoFalsa {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return {
    endpoint: ['https:', '', 'push.teste', `e2e-${randomUUID()}`].join('/'),
    p256dh: der.subarray(der.length - 65).toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  };
}

async function trocarOServicoDePush(page: Page, inscricao: InscricaoFalsa): Promise<void> {
  await page.addInitScript((falsa: InscricaoFalsa) => {
    Reflect.set(globalThis, 'inscricaoDePushFalsa', falsa);
  }, inscricao);
  await page.addInitScript({ path: CAMINHO_DO_SERVICO_FALSO });
}

function pedidosDePermissao(page: Page): Promise<unknown> {
  return page.evaluate((): unknown => Reflect.get(globalThis, 'pedidosDePermissaoDePush'));
}

test.describe('D5 · D-956 · push no aparelho', () => {
  test('liga depois do toque, registra a inscrição e a apaga ao sair da conta', async ({ page, context, baseURL }) => {
    const inscricao = inscricaoFalsa();
    await context.grantPermissions(['notifications'], { origin: baseURL ?? '' });
    await trocarOServicoDePush(page, inscricao);

    await entrarCompleto(page, EMAIL);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.goto(`/fazenda/${FAZENDA_ID}/notificacoes`);

    const ligar = page.getByRole('button', { name: 'Ligar avisos neste aparelho' });
    await expect(ligar).toBeVisible();
    expect(inscricoesDaPessoa(inscricao.endpoint)).toBe(0);
    expect(await pedidosDePermissao(page)).toBe(0);
    await ligar.click();
    await expect(page.getByText('Avisos ligados neste aparelho.')).toBeVisible();
    expect(await pedidosDePermissao(page)).toBe(1);
    expect(inscricoesDaPessoa(inscricao.endpoint)).toBe(1);

    await page.goto(`/fazenda/${FAZENDA_ID}/perfil`);
    await page.getByRole('button', { name: 'Sair' }).first().click();
    await expect(page).toHaveURL(/\/entrar/);
    expect(inscricoesDaPessoa(inscricao.endpoint)).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('teste:push:inscrito'))).toBeNull();
  });
});
