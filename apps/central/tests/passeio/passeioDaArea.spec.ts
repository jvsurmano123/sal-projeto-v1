import { expect, test, type Page } from '@playwright/test';
import { SENHA_LOCAL_DO_SEED } from '../../../../scripts/semear-banco.mjs';
import { PORTA_DE_DESENVOLVIMENTO } from '../../vite.config';
import { entrar, passarPelaSegundaConfirmacao } from '../acesso/passos';
import { conferirCaminho } from './conferirCaminho.ts';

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
      `/fazendas/${SERRA}/pbc`,
      `/fazendas/${SERRA}/linha-do-tempo`,
      `/fazendas/${SERRA}/lotes`,
      `/fazendas/${SERRA}/projecao-de-rebanho`,
      `/fazendas/${SERRA}/lotes-encerrados`,
      `/fazendas/${SERRA}/lotes-em-massa`,
      `/fazendas/${SERRA}/historicos-do-rebanho`,
      `/fazendas/${SERRA}/compras-e-vendas`,
      `/fazendas/${SERRA}/fechamento-de-consumo`,
      `/fazendas/${SERRA}/formulas`,
      `/fazendas/${SERRA}/dieta-planejada`,
      `/fazendas/${SERRA}/confinamento`,
      `/fazendas/${SERRA}/mapa`,
      `/fazendas/${SERRA}/tratos`,
      `/fazendas/${SERRA}/areas-e-chuva`,
      `/fazendas/${SERRA}/analise-de-pastagens`,
      `/fazendas/${SERRA}/plano-tatico`,
      `/fazendas/${SERRA}/calendario-sanitario`,
      `/fazendas/${SERRA}/metas`,
      `/fazendas/${SERRA}/saldos`,
      `/fazendas/${SERRA}/projecao-de-insumos`,
      `/fazendas/${SERRA}/tabela-de-precos`,
      `/fazendas/${SERRA}/visitas`,
      `/fazendas/${SERRA}/acoes`,
      `/fazendas/${SERRA}/alertas`,
      `/fazendas/${SERRA}/revisoes`,
      `/fazendas/${SERRA}/sugestoes`,
      `/fazendas/${SERRA}/distribuicoes`,
      `/fazendas/${SERRA}/entregas`,
      `/fazendas/${SERRA}/cofre`,
      `/fazendas/${SERRA}/dossie`,
      `/fazendas/${SERRA}/retrospectiva`,
      `/fazendas/${SERRA}/estrutura`,
      `/fazendas/${SERRA}/contrato`,
      `/fazendas/${SERRA}/importar-pastos`,
      `/fazendas/${SERRA}/configuracoes`,
      '/visitas/00000000-0000-0000-0000-000000000000',
      '/visitas/00000000-0000-0000-0000-000000000000/relatorio',
      `/implantacao/${SERRA}`,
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

for (const papel of PAPEIS) {
  test(`passeio · ${papel.nome} · todas as telas da área abrem sem erro`, async ({ browser, page }) => {
    const problemas: string[] = [];
    await entrarCompleto(page, papel.email);
    const estadoDaSessao = await page.context().storageState();

    for (const caminho of papel.caminhos) {
      problemas.push(
        ...(await conferirCaminho({ navegador: browser, estadoDaSessao, endereco: ENDERECO_DO_APP }, caminho)),
      );
    }

    expect(problemas, `Problemas no passeio de ${papel.nome}`).toEqual([]);
  });
}
