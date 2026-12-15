export type TipoDePadraoPublicavel =
  | 'categorias'
  | 'forrageiras'
  | 'parametros_manejo'
  | 'racas'
  | 'causas_morte'
  | 'fatores'
  | 'modelos_sanitarios'
  | 'metas'
  | 'alertas'
  | 'saude'
  | 'roteiro_visita'
  | 'recomendacoes'
  | 'pops'
  | 'trilha'
  | 'km_padrao'
  | 'insumos';

export type ResumoDoCatalogo =
  | 'categorias'
  | 'forrageiras'
  | 'parametros_manejo'
  | 'racas'
  | 'causas_morte'
  | 'metas'
  | 'trilha'
  | 'km_padrao'
  | 'insumos'
  | 'modelos_sanitarios'
  | 'alertas'
  | 'saude'
  | 'roteiro_visita';

export type ItemDoCatalogo = {
  readonly tipo: TipoDePadraoPublicavel;
  readonly tela: string;
  readonly nome: string;
  readonly endereco: string | null;
  readonly leitor: string | null;
  readonly consumidorPrevisto: string | null;
  readonly resumo: ResumoDoCatalogo | null;
};

export const CATALOGO_DOS_PADROES = [
  {
    tipo: 'categorias',
    tela: 'T-601',
    nome: 'Categorias animais',
    endereco: '/padroes/categorias',
    leitor: 'Núcleo',
    consumidorPrevisto: null,
    resumo: 'categorias',
  },
  {
    tipo: 'forrageiras',
    tela: 'T-602',
    nome: 'Forrageiras',
    endereco: '/padroes/forrageiras',
    leitor: 'Núcleo',
    consumidorPrevisto: null,
    resumo: 'forrageiras',
  },
  {
    tipo: 'parametros_manejo',
    tela: 'T-601',
    nome: 'Parâmetros de manejo',
    endereco: '/padroes/parametros-de-manejo',
    leitor: 'Núcleo',
    consumidorPrevisto: null,
    resumo: 'parametros_manejo',
  },
  {
    tipo: 'racas',
    tela: 'T-612',
    nome: 'Raças',
    endereco: '/padroes/causas-e-racas',
    leitor: 'Núcleo',
    consumidorPrevisto: null,
    resumo: 'racas',
  },
  {
    tipo: 'causas_morte',
    tela: 'T-612',
    nome: 'Causas de morte',
    endereco: '/padroes/causas-e-racas',
    leitor: 'Núcleo',
    consumidorPrevisto: null,
    resumo: 'causas_morte',
  },
  {
    tipo: 'metas',
    tela: 'T-606',
    nome: 'Metas e semáforo',
    endereco: '/padroes/metas',
    leitor: 'Consultor',
    consumidorPrevisto: null,
    resumo: 'metas',
  },
  {
    tipo: 'trilha',
    tela: 'T-613',
    nome: 'Conhecimento e trilha',
    endereco: '/padroes/trilha',
    leitor: 'Consultor · Central de ajuda',
    consumidorPrevisto: null,
    resumo: 'trilha',
  },
  {
    tipo: 'pops',
    tela: 'T-611',
    nome: 'POPs',
    endereco: '/padroes/pops',
    leitor: null,
    consumidorPrevisto: 'Campo (a confirmar)',
    resumo: null,
  },
  {
    tipo: 'fatores',
    tela: 'T-603',
    nome: 'Fatores de condição e tolerâncias',
    endereco: '/padroes/fatores',
    leitor: null,
    consumidorPrevisto: 'tolerâncias: E4 · fatores de condição: a confirmar',
    resumo: null,
  },
  {
    tipo: 'modelos_sanitarios',
    tela: 'T-605',
    nome: 'Modelos sanitários',
    endereco: '/padroes/modelos-sanitarios',
    leitor: 'Página do cliente · Calendário sanitário (E6)',
    consumidorPrevisto: null,
    resumo: 'modelos_sanitarios',
  },
  {
    tipo: 'alertas',
    tela: 'T-607',
    nome: 'Alertas e prazos',
    endereco: '/padroes/alertas',
    leitor: 'Motor de alertas e prazos das entregas (D2)',
    consumidorPrevisto: null,
    resumo: 'alertas',
  },
  {
    tipo: 'saude',
    tela: 'T-608',
    nome: 'Nota de saúde e tempos padrão',
    endereco: '/padroes/saude',
    leitor: 'Motor da nota de saúde (D3) · custo das horas (E13)',
    consumidorPrevisto: null,
    resumo: 'saude',
  },
  {
    tipo: 'roteiro_visita',
    tela: 'T-609',
    nome: 'Roteiro de visita',
    endereco: '/padroes/roteiro-de-visita',
    leitor: 'Campo · Roteiro da visita do consultor (E1)',
    consumidorPrevisto: null,
    resumo: 'roteiro_visita',
  },
  {
    tipo: 'recomendacoes',
    tela: 'T-610',
    nome: 'Recomendações padrão',
    endereco: '/padroes/recomendacoes',
    leitor: null,
    consumidorPrevisto: null,
    resumo: null,
  },
  {
    tipo: 'km_padrao',
    tela: 'T-108',
    nome: 'Valor do km',
    endereco: null,
    leitor: 'Consultor · Despesas e km da visita',
    consumidorPrevisto: null,
    resumo: 'km_padrao',
  },
  {
    tipo: 'insumos',
    tela: 'T-604',
    nome: 'Insumos e embalagens',
    endereco: '/padroes/insumos',
    leitor: 'Página do cliente · Estoque',
    consumidorPrevisto: null,
    resumo: 'insumos',
  },
] as const satisfies ReadonlyArray<ItemDoCatalogo>;

export function motivoDoPadraoSemEfeito(tipo: TipoDePadraoPublicavel): string {
  const item = CATALOGO_DOS_PADROES.find((candidato) => candidato.tipo === tipo);
  if (item === undefined) throw new Error(`padrão fora do catálogo: ${tipo}`);
  return item.consumidorPrevisto === null
    ? `${item.nome} ainda não tem módulo que o leia; o consumidor está a confirmar.`
    : `${item.nome} ainda não tem módulo que o leia. Consumidor previsto: ${item.consumidorPrevisto}.`;
}
