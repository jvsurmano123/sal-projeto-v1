export type EstadoDoEnvio =
  | { readonly tipo: 'parado'; readonly ultimoEnvioEm: string | null }
  | { readonly tipo: 'enviando'; readonly ultimoEnvioEm: string | null; readonly totalNoInicio: number }
  | {
      readonly tipo: 'falhou';
      readonly ultimoEnvioEm: string | null;
      readonly motivo: 'sem_conexao' | 'falha_no_servidor';
    };
