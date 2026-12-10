import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

type EstadoDaSessao = Awaited<ReturnType<BrowserContext['storageState']>>;

const TETO_DA_ESPERA = 15_000;

const CONTEUDO_FINAL = [
  'main table',
  'main [role="table"]',
  'main [role="status"]:not([aria-busy="true"])',
  'main [role="alert"]',
  'main [role="img"]',
  'main form',
  'main article',
  'main section',
  'main ul',
  'main dl',
  'main p',
  'main h2',
].join(', ');

export async function esperarDadosProntos(pagina: Page, teto = TETO_DA_ESPERA): Promise<void> {
  await expect(pagina.locator(CONTEUDO_FINAL).first()).toBeVisible({ timeout: teto });
  await expect(pagina.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: teto });
}

async function abrirCaminho(pagina: Page, caminho: string): Promise<boolean> {
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    try {
      await pagina.goto(caminho, { waitUntil: 'domcontentloaded' });
      return true;
    } catch (erro) {
      if (!String(erro).includes('ERR_ABORTED')) throw erro;
    }
  }
  return false;
}

type NavegadorDoPasseio = {
  readonly navegador: Browser;
  readonly estadoDaSessao: EstadoDaSessao;
  readonly endereco: string;
};

export async function conferirCaminho(contextoDoPasseio: NavegadorDoPasseio, caminho: string): Promise<string[]> {
  const { navegador, estadoDaSessao, endereco } = contextoDoPasseio;
  const problemas: string[] = [];
  const contexto = await navegador.newContext({
    storageState: estadoDaSessao,
    baseURL: endereco,
    viewport: { width: 1440, height: 900 },
  });
  const nova = await contexto.newPage();
  const errosDePagina: string[] = [];
  nova.on('pageerror', (erro) => {
    errosDePagina.push(String(erro));
  });
  nova.on('console', (mensagem) => {
    if (mensagem.type() === 'error') errosDePagina.push(`console: ${mensagem.text()}`);
  });
  const abriu = await abrirCaminho(nova, caminho);
  if (!abriu) {
    await contexto.close();
    return [`${caminho}: a navegação foi interrompida`];
  }
  try {
    await esperarDadosProntos(nova);
    await expect(nova).not.toHaveURL(/\/entrar$/, { timeout: 5_000 });
  } catch {
    const diagnostico = await nova.evaluate(() => {
      const regioes = document.querySelectorAll('main');
      const principal = regioes[0];
      const ocupadas = document.querySelectorAll('[aria-busy="true"]').length;
      const texto = (principal?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 160);
      return `${String(regioes.length)} main(s), ${String(ocupadas)} aria-busy, texto: ${texto}`;
    });
    await contexto.close();
    return [
      `${caminho}: a tela não mostrou o conteúdo final nem um estado final dentro do teto de tempo (${diagnostico})`,
    ];
  }
  if ((await nova.getByRole('heading', { name: 'Página não encontrada' }).count()) > 0) {
    problemas.push(`${caminho}: página não encontrada`);
  }
  if ((await nova.getByText('Esta área não está disponível para você').count()) > 0) {
    problemas.push(`${caminho}: sem permissão`);
  }
  if ((await nova.getByText('Dados de exemplo').count()) > 0) {
    problemas.push(`${caminho}: dado de exemplo em tela real`);
  }
  if ((await nova.getByText(/Simulado/).count()) > 0) {
    problemas.push(`${caminho}: simulado em tela real`);
  }
  if ((await nova.getByText(/Exemplo: nada foi gravado/).count()) > 0) {
    problemas.push(`${caminho}: aviso de exemplo em tela real`);
  }
  if ((await nova.getByRole('heading', { name: 'Entrar na Central' }).count()) > 0) {
    problemas.push(`${caminho}: voltou para a tela de entrar`);
  }
  if (errosDePagina.length > 0) problemas.push(`${caminho}: ${errosDePagina.join(' | ')}`);
  await contexto.close();
  return problemas;
}
