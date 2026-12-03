import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { PORTA_DE_DESENVOLVIMENTO } from '../../vite.config';
import { digitarOCodigoDoApp, entrar, ligarOAutenticador } from '../acesso/passos';

const SERRA = '5eed0003-0000-4000-8000-000000000001';
const ENDERECO_DO_APP = `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`;

const PAPEIS = [
  {
    nome: 'consultor',
    email: 'consultor@maxima.test',
    caminhos: [
      '/carteira',
      '/meu-dia',
      '/agenda',
      '/agenda/roteiro',
      '/alertas',
      '/acoes',
      '/despesas',
      '/conhecimento',
      '/assistente',
      '/busca',
      '/notificacoes',
      '/previsao-de-nucleo',
      '/clientes/novo',
      '/ajuda',
      '/perfil',
      '/perfil/agentes',
      '/mais',
      `/fazendas/${SERRA}/pastos`,
      `/fazendas/${SERRA}/lotacao`,
      `/fazendas/${SERRA}/planejamento-forrageiro`,
      `/fazendas/${SERRA}/pan`,
      `/fazendas/${SERRA}/ajustes-locais`,
      `/fazendas/${SERRA}/pan/entrega`,
    ],
  },
  {
    nome: 'gestor',
    email: 'gestor@maxima.test',
    caminhos: [
      '/carteira',
      '/gestao/equipe',
      '/gestao/carteira',
      '/gestao/previsao-de-nucleo',
      '/gestao/aprovacoes',
      '/gestao/contratos',
      '/gestao/capacidade',
      '/gestao/satisfacao',
      '/gestao/distribuir-carteira',
      '/gestao/relatorio-gerencial',
      '/perfil',
    ],
  },
  {
    nome: 'diretoria',
    email: 'diretoria-tecnica@maxima.test',
    caminhos: [
      '/carteira',
      '/gestao/equipe',
      '/gestao/carteira',
      '/gestao/previsao-de-nucleo',
      '/gestao/aprovacoes',
      '/gestao/contratos',
      '/gestao/capacidade',
      '/gestao/satisfacao',
      '/gestao/distribuir-carteira',
      '/gestao/relatorio-gerencial',
      '/diretoria/margem',
      '/diretoria/custo-de-ia',
      '/padroes',
      '/padroes/categorias',
      '/padroes/forrageiras',
      '/padroes/parametros-de-manejo',
      '/padroes/fatores',
      '/padroes/insumos',
      '/padroes/modelos-sanitarios',
      '/padroes/metas',
    ],
  },
  {
    nome: 'dono',
    email: 'admin@serradourada.test',
    caminhos: [
      `/fazenda/${SERRA}/inicio`,
      `/fazenda/${SERRA}/rebanho`,
      `/fazenda/${SERRA}/pastagem`,
      `/fazenda/${SERRA}/nutricao`,
      `/fazenda/${SERRA}/plano-tatico`,
      `/fazenda/${SERRA}/estoque`,
      `/fazenda/${SERRA}/entregas`,
      `/fazenda/${SERRA}/acoes`,
      `/fazenda/${SERRA}/revisoes`,
      `/fazenda/${SERRA}/documentos`,
      `/fazenda/${SERRA}/linha-do-tempo`,
      `/fazenda/${SERRA}/distribuicoes`,
      `/fazenda/${SERRA}/aprovacoes`,
      `/fazenda/${SERRA}/equipe`,
      `/fazenda/${SERRA}/configuracoes`,
      `/fazenda/${SERRA}/notificacoes`,
      `/fazenda/${SERRA}/perfil`,
      `/fazenda/${SERRA}/mais`,
      `/fazenda/${SERRA}/ajuda`,
      `/fazenda/${SERRA}/avaliacao`,
      `/fazenda/${SERRA}/busca`,
    ],
  },
  {
    nome: 'gerente',
    email: 'gerente@serradourada.test',
    caminhos: [
      `/fazenda/${SERRA}/inicio`,
      `/fazenda/${SERRA}/rebanho`,
      `/fazenda/${SERRA}/pastagem`,
      `/fazenda/${SERRA}/nutricao`,
      `/fazenda/${SERRA}/plano-tatico`,
      `/fazenda/${SERRA}/estoque`,
      `/fazenda/${SERRA}/entregas`,
      `/fazenda/${SERRA}/acoes`,
      `/fazenda/${SERRA}/revisoes`,
      `/fazenda/${SERRA}/documentos`,
      `/fazenda/${SERRA}/linha-do-tempo`,
      `/fazenda/${SERRA}/distribuicoes`,
      `/fazenda/${SERRA}/aprovacoes`,
      `/fazenda/${SERRA}/equipe`,
      `/fazenda/${SERRA}/configuracoes`,
      `/fazenda/${SERRA}/perfil`,
    ],
  },
] as const;

async function aceitarOTermo(pagina: Page) {
  await pagina.getByRole('checkbox', { name: /Li e aceito o termo/ }).check();
  await pagina.getByRole('button', { name: 'Aceitar e continuar' }).click();
}

async function entrarCompleto(pagina: Page, email: string) {
  await pagina.goto('/');
  await entrar(pagina, email, SENHA_LOCAL_DO_SEED);
  await pagina.waitForLoadState('networkidle');
  await pagina.waitForTimeout(1000);
  for (let passo = 0; passo < 6; passo += 1) {
    if (await pagina.getByRole('heading', { name: 'Ligar o app autenticador' }).isVisible()) {
      await ligarOAutenticador(pagina, email);
    } else if (await pagina.getByRole('heading', { name: 'Segunda confirmação' }).isVisible()) {
      await digitarOCodigoDoApp(pagina, email);
    } else if (await pagina.getByRole('heading', { name: 'Antes de começar' }).isVisible()) {
      await aceitarOTermo(pagina);
    } else {
      return;
    }
    await pagina.waitForTimeout(400);
  }
}

async function abrirCaminho(pagina: Page, caminho: string): Promise<boolean> {
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    try {
      await pagina.goto(caminho, { waitUntil: 'domcontentloaded' });
      return true;
    } catch (erro) {
      if (!String(erro).includes('ERR_ABORTED')) throw erro;
      await pagina.waitForTimeout(500);
    }
  }
  return false;
}

for (const papel of PAPEIS) {
  test(`passeio · ${papel.nome} · todas as telas da área abrem sem erro`, async ({ browser, page }) => {
    const problemas: string[] = [];
    await entrarCompleto(page, papel.email);
    const estadoDaSessao = await page.context().storageState();

    for (const caminho of papel.caminhos) {
      const contexto = await browser.newContext({
        storageState: estadoDaSessao,
        baseURL: ENDERECO_DO_APP,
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
        problemas.push(`${caminho}: a navegação foi interrompida`);
        await contexto.close();
        continue;
      }
      await nova.waitForTimeout(300);
      const naoEncontrada = await nova.getByRole('heading', { name: 'Página não encontrada' }).count();
      if (naoEncontrada > 0) problemas.push(`${caminho}: página não encontrada`);
      const negado = await nova.getByText('Esta área não está disponível para você').count();
      if (negado > 0) problemas.push(`${caminho}: sem permissão`);
      if (errosDePagina.length > 0) problemas.push(`${caminho}: ${errosDePagina.join(' | ')}`);
      await contexto.close();
    }

    expect(problemas, `Problemas no passeio de ${papel.nome}`).toEqual([]);
  });
}
