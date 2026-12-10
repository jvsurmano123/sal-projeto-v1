import { expect, type Page } from '@playwright/test';

const SEGUNDOS_POR_TELA = 20;
const MILISSEGUNDOS_POR_AVISO = 1500;

export const PAGINA_DA_SERRA_DOURADA = '/fazendas/5eed0003-0000-4000-8000-000000000001';

type Tela = { readonly rotulo: string; readonly titulo: RegExp };
type Grupo = { readonly rotulo: string; readonly telas: readonly Tela[] };

const LOTE_DO_DETALHE = /Vacas paridas do Brejão/;

const GRUPOS: ReadonlyArray<Grupo> = [
  {
    rotulo: 'Visão',
    telas: [
      { rotulo: 'PBC', titulo: /^Visão · PBC$/ },
      { rotulo: 'Linha do tempo', titulo: /^Linha do tempo da fazenda$/ },
    ],
  },
  {
    rotulo: 'Rebanho',
    telas: [
      { rotulo: 'Lotes', titulo: /^Rebanho$/ },
      { rotulo: 'Projeção', titulo: /^Projeção de rebanho/ },
      { rotulo: 'Históricos', titulo: /^Rebanho$/ },
      { rotulo: 'Compras e vendas', titulo: /^Rebanho$/ },
      { rotulo: 'Encerrados', titulo: /^Rebanho$/ },
      { rotulo: 'Cadastro em massa', titulo: /^Cadastro de lotes em massa$/ },
    ],
  },
  {
    rotulo: 'Nutrição',
    telas: [
      { rotulo: 'PAN', titulo: /^PAN · Programa Anual de Nutrição/ },
      { rotulo: 'Fechamento', titulo: /^Fechamento de consumo$/ },
      { rotulo: 'Fórmulas', titulo: /^Suplementos e fórmulas$/ },
      { rotulo: 'Dieta planejada', titulo: /^Dieta planejada$/ },
      { rotulo: 'Confinamento', titulo: /^Confinamento$/ },
    ],
  },
  {
    rotulo: 'Pastagem',
    telas: [
      { rotulo: 'Mapa', titulo: /^Mapa e pastos$/ },
      { rotulo: 'Pastos', titulo: /^Pastos$/ },
      { rotulo: 'Lotação', titulo: /^Carga suporte$/ },
      { rotulo: 'Tratos', titulo: /^Tratos culturais$/ },
      { rotulo: 'Planejamento forrageiro', titulo: /^Planejamento forrageiro/ },
      { rotulo: 'ILP e chuva', titulo: /^Áreas integradas e chuva$/ },
      { rotulo: 'Análise', titulo: /^Análise de pastagens$/ },
    ],
  },
  {
    rotulo: 'Planos',
    telas: [
      { rotulo: 'Plano Tático', titulo: /^Plano Tático$/ },
      { rotulo: 'Calendário sanitário', titulo: /^Calendário sanitário$/ },
      { rotulo: 'Metas', titulo: /^Metas$/ },
    ],
  },
  {
    rotulo: 'Estoque',
    telas: [
      { rotulo: 'Saldos', titulo: /^Saldos de estoque$/ },
      { rotulo: 'Projeção de insumos', titulo: /^Projeção de insumos$/ },
      { rotulo: 'Tabela de preços', titulo: /^Tabela de preços do cliente$/ },
    ],
  },
  {
    rotulo: 'Rotina',
    telas: [
      { rotulo: 'Visitas', titulo: /^Visitas e relatórios$/ },
      { rotulo: 'Ações', titulo: /^Ações do cliente$/ },
      { rotulo: 'Alertas', titulo: /^Alertas do cliente$/ },
      { rotulo: 'Revisões', titulo: /^Revisões de sincronização$/ },
      { rotulo: 'Sugestões', titulo: /^Sugestões de correção$/ },
      { rotulo: 'Distribuições', titulo: /^Histórico de distribuições$/ },
    ],
  },
  {
    rotulo: 'Documentos',
    telas: [
      { rotulo: 'Entregas', titulo: /^Entregas$/ },
      { rotulo: 'Cofre', titulo: /^Cofre de documentos$/ },
      { rotulo: 'Dossiê de crédito', titulo: /^Dossiê de crédito$/ },
      { rotulo: 'Retrospectiva', titulo: /^Retrospectiva anual$/ },
    ],
  },
  {
    rotulo: 'Cadastro',
    telas: [
      { rotulo: 'Estrutura', titulo: /^Estrutura da fazenda$/ },
      { rotulo: 'Ajustes locais', titulo: /^Ajustes locais · manejo de pastagem$/ },
      { rotulo: 'Contrato', titulo: /^Contrato$/ },
      { rotulo: 'Importar pastos', titulo: /^Importar pastos$/ },
      { rotulo: 'Configurações', titulo: /^Configurações da fazenda$/ },
    ],
  },
];

async function mostrarDadosDeExemplo(pagina: Page): Promise<boolean> {
  const aviso = pagina.getByText('Dados de exemplo');
  return aviso
    .waitFor({ state: 'visible', timeout: MILISSEGUNDOS_POR_AVISO })
    .then(() => true)
    .catch(() => false);
}

async function abrirTela(pagina: Page, grupo: Grupo, tela: Tela) {
  const caminho = pagina.getByRole('navigation', { name: `Telas de ${grupo.rotulo}` });
  await caminho.getByRole('link', { name: tela.rotulo, exact: true }).click();
  await expect(pagina.getByRole('heading', { level: 2, name: tela.titulo }).first()).toBeVisible({
    timeout: SEGUNDOS_POR_TELA * 1000,
  });
}

export async function varrerAsTelasDaPaginaDoCliente(pagina: Page): Promise<ReadonlyArray<string>> {
  await pagina.goto(`${PAGINA_DA_SERRA_DOURADA}/pbc`);
  await expect(pagina.getByRole('heading', { level: 2, name: /^Visão · PBC$/ })).toBeVisible();
  const comExemplo: string[] = [];
  const abas = pagina.getByRole('tablist', { name: 'Abas da fazenda' });
  for (const grupo of GRUPOS) {
    await abas.getByRole('tab', { name: grupo.rotulo, exact: true }).click();
    for (const tela of grupo.telas) {
      await abrirTela(pagina, grupo, tela);
      if (await mostrarDadosDeExemplo(pagina)) comExemplo.push(tela.rotulo);
      if (tela.rotulo === 'Lotes') {
        await pagina
          .getByRole('link', { name: LOTE_DO_DETALHE })
          .first()
          .click({ timeout: SEGUNDOS_POR_TELA * 1000 });
        await expect(pagina.getByRole('heading', { level: 2, name: LOTE_DO_DETALHE }).first()).toBeVisible();
      }
    }
  }
  return comExemplo;
}
