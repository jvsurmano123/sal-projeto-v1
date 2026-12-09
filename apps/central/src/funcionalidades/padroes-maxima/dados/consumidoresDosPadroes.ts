export type ConsumidorDoPadrao = {
  readonly tela: string;
  readonly padrao: string;
  readonly consumidor: string | null;
};

export const CONSUMIDORES_DOS_PADROES = {
  fatores_e_tolerancias: {
    tela: 'T-603',
    padrao: 'Fatores de condição e tolerâncias',
    consumidor: 'tolerâncias: E4 · fatores de condição: a confirmar',
  },
  modelos_sanitarios: { tela: 'T-605', padrao: 'Modelos sanitários', consumidor: 'E6' },
  alertas: { tela: 'T-607', padrao: 'Limites de alerta', consumidor: 'D2' },
  saude: { tela: 'T-608', padrao: 'Pesos da nota de saúde', consumidor: 'D3' },
  roteiro_de_visita: { tela: 'T-609', padrao: 'Roteiro de visita', consumidor: 'E1' },
  recomendacoes: { tela: 'T-610', padrao: 'Recomendações padrão', consumidor: null },
} as const satisfies Readonly<Record<string, ConsumidorDoPadrao>>;

export const CONSUMIDOR_DOS_INSUMOS = 'E5 (estoque)' as const;

export const AVISO_DOS_INSUMOS =
  'Publicado aqui; as fazendas ainda não escolhem insumo pelo catálogo. Consumidor previsto: E5 (estoque).';

export const PADROES_DA_TELA_600 = ['forrageiras', 'manejo', 'categorias', 'racas', 'causas'] as const;

export const CONSUMIDORES_DA_TELA_600 = {
  forrageiras: 'Núcleo',
  manejo: 'Núcleo',
  categorias: 'Núcleo',
  racas: 'Núcleo',
  causas: 'Núcleo',
} as const satisfies Readonly<Record<(typeof PADROES_DA_TELA_600)[number], string>>;

export function motivoDoPadraoSemEfeito(chave: keyof typeof CONSUMIDORES_DOS_PADROES): string {
  const { padrao, consumidor } = CONSUMIDORES_DOS_PADROES[chave];
  return consumidor === null
    ? `${padrao} ainda não tem módulo que o leia; o consumidor está a confirmar.`
    : `${padrao} ainda não tem módulo que o leia. Consumidor previsto: ${consumidor}.`;
}
