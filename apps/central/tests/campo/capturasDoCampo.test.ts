import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  FAZENDA_ID,
  agoraDoProcesso,
  consultar,
  diaNaFazenda,
  entrarNoCampo,
  eventosDaFazenda,
  eventosNovos,
  faixaDoCampo,
  idsDosEventos,
} from './apoio';
import { BASE_DO_CAMPO, CAMINHO_DO_LEITOR, PREVIA, ROTA_DAS_FOTOS, ROTA_DOS_LANCAMENTOS } from './apoioDoDiaDeCampo';
import type { CochoSemeado, EstadosParaCapturar } from './tiposDoLeitor';

const CAMINHO_DO_SEMEADOR = join(process.cwd(), 'tests', 'campo', 'semeadorDasCapturas.js');
const PASTA_DAS_CAPTURAS = join(process.cwd(), 'test-results', 'capturas');
const RETIRO_DO_BREJAO = '5eed0006-0000-4000-8000-000000000003';
const NOME_DO_VALDIR = 'Valdir Souza Campos';
const MILISSEGUNDOS_POR_DIA = 86_400_000;

const NO_CELULAR = { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const NO_COMPUTADOR = {
  viewport: { width: 1280, height: 800 },
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
};

const VISTAS = [
  { nome: '360-claro', tema: 'claro', aparelho: NO_CELULAR },
  { nome: '360-escuro', tema: 'escuro', aparelho: NO_CELULAR },
  { nome: '1280-claro', tema: 'claro', aparelho: NO_COMPUTADOR },
] as const;

type TelaCapturada = {
  readonly nome: string;
  readonly caminho: string;
  readonly provas: (page: Page) => ReadonlyArray<Locator>;
};

function telasDoCampo({ cochoId, loteId }: CochoSemeado): ReadonlyArray<TelaCapturada> {
  return [
    {
      nome: 'pendencias',
      caminho: 'pendencias',
      provas: (page) => [
        page.getByRole('heading', { name: 'Pendências de envio' }),
        page.getByText('Guardado, mas ainda não entrou nos números. Não lance de novo.'),
        page.getByText('Esta foto não pode ser enviada'),
        page.getByText(`Esta foto só sobe com a conta de ${NOME_DO_VALDIR}`),
        page.getByText(`Espera ${NOME_DO_VALDIR} entrar`),
        page.getByText('Este mês já está fechado.'),
        page.getByRole('button', { name: 'Enviar agora' }).first(),
      ],
    },
    {
      nome: 'pronto',
      caminho: 'pronto',
      provas: (page) => [
        page.getByRole('heading', { name: 'Pronto para o campo' }),
        page.getByText('A Central abre sem sinal neste aparelho.').first(),
      ],
    },
    {
      nome: 'menu',
      caminho: 'menu',
      provas: (page) => [
        page.getByRole('button', { name: 'Sair' }),
        page.getByText(/^Você tem 2 lançamentos não enviados, 1 lançamento com problema e 2 fotos não enviadas\./),
      ],
    },
    {
      nome: 'rota',
      caminho: 'distribuicao/rota',
      provas: (page) => [
        page.getByRole('heading', { name: 'Rota do dia' }),
        page.getByText('Ainda não entrou nos números').first(),
      ],
    },
    {
      nome: 'formulario-bloqueado',
      caminho: `distribuicao/${cochoId}?lote=${encodeURIComponent(loteId)}`,
      provas: (page) => [
        page.getByRole('heading', { name: 'Lançar distribuição' }),
        page.getByText(/Este cocho já tem 6 sacos lançados/),
        page.getByRole('button', { name: 'Já lançado. Veja em Pendências' }),
      ],
    },
  ];
}

async function prepararAparelho(page: Page): Promise<CochoSemeado> {
  const context = page.context();
  await context.addInitScript({ path: CAMINHO_DO_LEITOR });
  await context.addInitScript({ path: CAMINHO_DO_SEMEADOR });
  await context.route(ROTA_DOS_LANCAMENTOS, (rota) => rota.abort('internetdisconnected'));
  await context.route(ROTA_DAS_FOTOS, (rota) => rota.abort('internetdisconnected'));
  await page.goto(`${PREVIA}/entrar?voltar=%2Fcampo`);
  await entrarNoCampo(page, 'gerente@serradourada.test');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const agora = agoraDoProcesso();
  const estados: EstadosParaCapturar = {
    fazendaId: FAZENDA_ID,
    retiroId: RETIRO_DO_BREJAO,
    dia: diaNaFazenda(agora),
    vespera: diaNaFazenda(new Date(agora.getTime() - MILISSEGUNDOS_POR_DIA)),
    instante: agora.toISOString(),
    outraPessoa: {
      id: consultar(`SELECT id FROM central.usuario WHERE email = 'vaqueiro@serradourada.test'`),
      nome: NOME_DO_VALDIR,
    },
  };
  const cocho = await page.evaluate(
    (pedido: EstadosParaCapturar) => window.semearEstadosParaCapturar?.(pedido) ?? Promise.resolve(null),
    estados,
  );
  if (cocho === null) throw new Error('não semeou os estados que as capturas mostram');
  return cocho;
}

async function escolherTemaERetiro(page: Page, tema: string): Promise<void> {
  await page.evaluate(
    (escolha: { tema: string; chaveDoRetiro: string; retiroId: string }) => {
      window.localStorage.setItem('central:campo:tema', escolha.tema);
      window.localStorage.setItem(escolha.chaveDoRetiro, escolha.retiroId);
    },
    { tema, chaveDoRetiro: `central:campo:retiro:${FAZENDA_ID}`, retiroId: RETIRO_DO_BREJAO },
  );
}

async function sobraLateral(page: Page): Promise<number> {
  return page.evaluate(() => {
    const caixas = [document.documentElement, document.body, ...document.querySelectorAll('main')];
    return Math.max(...caixas.map((caixa) => caixa.scrollWidth - caixa.clientWidth));
  });
}

async function botoesSobreOTitulo(page: Page): Promise<number> {
  return page.evaluate(() => {
    const topo = document.querySelector('header');
    const titulo = topo?.querySelector('h1')?.parentElement;
    if (topo === null || titulo === null || titulo === undefined) return 0;
    const escrito = document.createRange();
    escrito.selectNodeContents(titulo);
    const texto = escrito.getBoundingClientRect();
    return [...topo.querySelectorAll('button, a')].filter((botao) => {
      const caixa = botao.getBoundingClientRect();
      const cruzaNaLargura = caixa.left < texto.right && caixa.right > texto.left;
      return caixa.width > 0 && cruzaNaLargura && caixa.top < texto.bottom && caixa.bottom > texto.top;
    }).length;
  });
}

async function capturar(page: Page, tela: TelaCapturada, vista: string): Promise<void> {
  await page.goto(`${BASE_DO_CAMPO}/${tela.caminho}`);
  for (const prova of tela.provas(page)) await expect(prova, `${tela.nome} em ${vista}`).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({
    path: join(PASTA_DAS_CAPTURAS, `${tela.nome}-${vista}.png`),
    fullPage: true,
    animations: 'disabled',
  });
}

for (const { nome, tema, aparelho } of VISTAS) {
  test.describe(`SAA-263 · capturas do campo em ${nome}`, () => {
    test.use(aparelho);

    test('mostra os estados novos sem rolagem lateral e sem gravar nada no servidor', async ({ page }) => {
      const antes = idsDosEventos(eventosDaFazenda());
      const cocho = await prepararAparelho(page);
      await escolherTemaERetiro(page, tema);
      for (const tela of telasDoCampo(cocho)) {
        await capturar(page, tela, nome);
        expect(await sobraLateral(page), `${tela.nome} em ${nome} não rola para o lado`).toBeLessThanOrEqual(0);
        expect(await botoesSobreOTitulo(page), `${tela.nome} em ${nome} mostra o título inteiro`).toBe(0);
        await expect(page.locator('html')).toHaveClass(tema === 'escuro' ? /\bdark\b/ : /^(?!.*\bdark\b)/);
      }
      await page.goto(BASE_DO_CAMPO);
      await expect(faixaDoCampo(page, /1 com problema/)).toBeVisible();
      expect(eventosNovos(antes), 'as capturas não gravam no servidor').toHaveLength(0);
    });
  });
}
