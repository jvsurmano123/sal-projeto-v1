export const SERVICOS_EXTERNOS = [
  'email',
  'push',
  'ia',
  'transcricao',
  'whatsapp',
  'satelite',
  'clima',
  'cotacoes',
  'sentry',
] as const;

export type ServicoExterno = (typeof SERVICOS_EXTERNOS)[number];

export function ehServicoExterno(informado: string): informado is ServicoExterno {
  return SERVICOS_EXTERNOS.some((servico) => servico === informado);
}
