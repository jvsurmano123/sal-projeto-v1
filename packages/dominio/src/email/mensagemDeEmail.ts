export const TIPOS_DE_EMAIL = ['convite', 'aviso', 'resumo'] as const;

export type TipoDeEmail = (typeof TIPOS_DE_EMAIL)[number];

export type MensagemDeEmail = {
  readonly para: string;
  readonly assunto: string;
  readonly texto: string;
};

export const ASSUNTO_DO_CONVITE = 'Convite para a Central Máxima';
