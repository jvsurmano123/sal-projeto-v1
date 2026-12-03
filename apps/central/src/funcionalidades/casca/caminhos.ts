export const CAMINHO_DA_CARTEIRA = '/carteira';
export const CAMINHO_DOS_PADROES = '/padroes';
export const CAMINHO_DAS_FAZENDAS = '/fazendas';
export const CAMINHO_DAS_FORRAGEIRAS = `${CAMINHO_DOS_PADROES}/forrageiras`;
export const CAMINHO_DOS_PARAMETROS_DE_MANEJO = `${CAMINHO_DOS_PADROES}/parametros-de-manejo`;
export const CAMINHO_DA_FAZENDA = '/fazenda';

export const CAMINHOS_DA_MAXIMA = {
  meuDia: '/meu-dia',
  agenda: '/agenda',
  roteiro: '/agenda/roteiro',
  visitas: '/visitas',
  alertas: '/alertas',
  acoes: '/acoes',
  despesas: '/despesas',
  conhecimento: '/conhecimento',
  assistente: '/assistente',
  busca: '/busca',
  notificacoes: '/notificacoes',
  previsaoDeNucleo: '/previsao-de-nucleo',
  novoCliente: '/clientes/novo',
  implantacao: '/implantacao',
  ajuda: '/ajuda',
  perfil: '/perfil',
  agentes: '/perfil/agentes',
  mais: '/mais',
  equipe: '/gestao/equipe',
  carteiraDaRegiao: '/gestao/carteira',
  nucleoDaRegiao: '/gestao/previsao-de-nucleo',
  aprovacoes: '/gestao/aprovacoes',
  contratos: '/gestao/contratos',
  capacidade: '/gestao/capacidade',
  satisfacao: '/gestao/satisfacao',
  distribuir: '/gestao/distribuir-carteira',
  relatorio: '/gestao/relatorio-gerencial',
  margem: '/diretoria/margem',
  custoDeIa: '/diretoria/custo-de-ia',
} as const;

export const PADROES_DO_MENU = [
  { trecho: '', rotulo: 'Visão geral e versões' },
  { trecho: '/categorias', rotulo: 'Categorias animais' },
  { trecho: '/forrageiras', rotulo: 'Forrageiras' },
  { trecho: '/parametros-de-manejo', rotulo: 'Parâmetros de manejo' },
  { trecho: '/fatores', rotulo: 'Fatores e tolerâncias' },
  { trecho: '/insumos', rotulo: 'Insumos e embalagens' },
  { trecho: '/modelos-sanitarios', rotulo: 'Modelos sanitários' },
  { trecho: '/metas', rotulo: 'Metas e semáforo' },
  { trecho: '/alertas', rotulo: 'Alertas e prazos' },
  { trecho: '/saude', rotulo: 'Nota de saúde e tempos' },
  { trecho: '/roteiro-de-visita', rotulo: 'Roteiro de visita' },
  { trecho: '/recomendacoes', rotulo: 'Recomendações' },
  { trecho: '/pops', rotulo: 'POPs' },
  { trecho: '/causas-e-racas', rotulo: 'Causas de morte e raças' },
  { trecho: '/trilha', rotulo: 'Conhecimento e trilha' },
].map(({ trecho, rotulo }) => ({ para: `${CAMINHO_DOS_PADROES}${trecho}`, rotulo }));

export const PADROES_DO_NUCLEO = PADROES_DO_MENU.filter(({ para }) =>
  [CAMINHO_DOS_PADROES, CAMINHO_DAS_FORRAGEIRAS, CAMINHO_DOS_PARAMETROS_DE_MANEJO].includes(para),
);

export function caminhoNaFazenda(fazendaId: string, trecho: string) {
  return `${CAMINHO_DA_FAZENDA}/${encodeURIComponent(fazendaId)}/${trecho}`;
}
