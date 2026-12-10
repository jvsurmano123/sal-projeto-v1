import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

type EstadoDaSessao = Awaited<ReturnType<BrowserContext['storageState']>>;

const TETO_DA_ESPERA = 15_000;

function temTextoFinal(): boolean {
  if (document.querySelector('[aria-busy="true"]') !== null) return false;
  const principal = document.querySelector('main');
  if (principal === null) return false;
  const folhas = [...principal.querySelectorAll('*')].filter(
    (elemento) =>
      elemento.children.length === 0 &&
      !['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(elemento.tagName) &&
      elemento.closest('header, nav, [role="status"], [role="tablist"], .sr-only') === null,
  );
  return folhas.some((elemento) => elemento.textContent.trim().length > 0);
}

export async function esperarDadosProntos(pagina: Page, teto = TETO_DA_ESPERA): Promise<void> {
  await expect
    .poll(() => pagina.evaluate(temTextoFinal), {
      timeout: teto,
      message: 'conteúdo final ou estado final (sem aria-busy)',
    })
    .toBe(true);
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
