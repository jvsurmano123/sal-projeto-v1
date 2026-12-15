type TelaDaAba = { readonly id: string; readonly rotulo: string };

type AbaDoCliente = {
  readonly id: string;
  readonly rotulo: string;
  readonly telas: readonly [TelaDaAba, ...TelaDaAba[]];
};

export const ABAS_DO_CLIENTE = [
  {
    id: 'visao',
    rotulo: 'Visão',
    telas: [
      { id: 'pbc', rotulo: 'PBC' },
      { id: 'linha-do-tempo', rotulo: 'Linha do tempo' },
    ],
  },
  {
    id: 'rebanho',
    rotulo: 'Rebanho',
    telas: [
      { id: 'lotes', rotulo: 'Lotes' },
      { id: 'projecao-de-rebanho', rotulo: 'Projeção' },
      { id: 'historicos-do-rebanho', rotulo: 'Históricos' },
      { id: 'compras-e-vendas', rotulo: 'Compras e vendas' },
      { id: 'lotes-encerrados', rotulo: 'Encerrados' },
      { id: 'lotes-em-massa', rotulo: 'Cadastro em massa' },
    ],
  },
  {
    id: 'nutricao',
    rotulo: 'Nutrição',
    telas: [
      { id: 'pan', rotulo: 'PAN' },
      { id: 'fechamento-de-consumo', rotulo: 'Fechamento' },
      { id: 'formulas', rotulo: 'Fórmulas' },
      { id: 'dieta-planejada', rotulo: 'Dieta planejada' },
      { id: 'confinamento', rotulo: 'Confinamento' },
    ],
  },
  {
    id: 'pastagem',
    rotulo: 'Pastagem',
    telas: [
      { id: 'mapa', rotulo: 'Mapa' },
      { id: 'pastos', rotulo: 'Pastos' },
      { id: 'lotacao', rotulo: 'Lotação' },
      { id: 'tratos', rotulo: 'Tratos' },
      { id: 'planejamento-forrageiro', rotulo: 'Planejamento forrageiro' },
      { id: 'areas-e-chuva', rotulo: 'ILP e chuva' },
      { id: 'analise-de-pastagens', rotulo: 'Análise' },
    ],
  },
  {
    id: 'planos',
    rotulo: 'Planos',
    telas: [
      { id: 'plano-tatico', rotulo: 'Plano Tático' },
      { id: 'calendario-sanitario', rotulo: 'Calendário sanitário' },
      { id: 'metas', rotulo: 'Metas' },
    ],
  },
  {
    id: 'estoque',
    rotulo: 'Estoque',
    telas: [
      { id: 'saldos', rotulo: 'Saldos' },
      { id: 'projecao-de-insumos', rotulo: 'Projeção de insumos' },
      { id: 'tabela-de-precos', rotulo: 'Tabela de preços' },
    ],
  },
  {
    id: 'rotina',
    rotulo: 'Rotina',
    telas: [
      { id: 'visitas', rotulo: 'Visitas' },
      { id: 'acoes', rotulo: 'Ações' },
      { id: 'alertas', rotulo: 'Alertas' },
      { id: 'revisoes', rotulo: 'Revisões' },
      { id: 'sugestoes', rotulo: 'Sugestões' },
      { id: 'distribuicoes', rotulo: 'Distribuições' },
    ],
  },
  {
    id: 'documentos',
    rotulo: 'Documentos',
    telas: [
      { id: 'entregas', rotulo: 'Entregas' },
      { id: 'cofre', rotulo: 'Cofre' },
      { id: 'dossie', rotulo: 'Dossiê de crédito' },
      { id: 'retrospectiva', rotulo: 'Retrospectiva' },
    ],
  },
  {
    id: 'cadastro',
    rotulo: 'Cadastro',
    telas: [
      { id: 'estrutura', rotulo: 'Estrutura' },
      { id: 'ajustes-locais', rotulo: 'Ajustes locais' },
      { id: 'contrato', rotulo: 'Contrato' },
      { id: 'socios', rotulo: 'Sócios' },
      { id: 'importar-pastos', rotulo: 'Importar pastos' },
      { id: 'configuracoes', rotulo: 'Configurações' },
    ],
  },
] as const satisfies readonly AbaDoCliente[];

export type GrupoDoCliente = (typeof ABAS_DO_CLIENTE)[number];
export type AbaDoNucleo = GrupoDoCliente['telas'][number]['id'];

export const ABA_INICIAL: AbaDoNucleo = 'pbc';

const TELAS: readonly { readonly grupo: GrupoDoCliente; readonly tela: AbaDoNucleo }[] = ABAS_DO_CLIENTE.flatMap(
  (grupo) => grupo.telas.map((tela) => ({ grupo, tela: tela.id })),
);

function telaInicial() {
  return { grupo: ABAS_DO_CLIENTE[0], tela: ABA_INICIAL };
}

export function telaDoEndereco(caminho: string) {
  const trecho = caminho.split('/').filter((parte) => parte !== '')[2];
  return TELAS.find(({ tela }) => tela === trecho) ?? telaInicial();
}

export function telaDeEntradaDoGrupo(grupoId: string): AbaDoNucleo | undefined {
  return ABAS_DO_CLIENTE.find((grupo) => grupo.id === grupoId)?.telas[0].id;
}
