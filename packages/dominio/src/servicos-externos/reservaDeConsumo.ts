import type { ServicoExterno } from './servicoExterno.ts';

export const MOTIVOS_DE_RECUSA = [
  'servico_desligado',
  'limite_diario',
  'limite_mensal',
  'limite_de_custo',
  'limite_da_pessoa',
] as const;

export type MotivoDeRecusa = (typeof MOTIVOS_DE_RECUSA)[number];

export function ehMotivoDeRecusa(informado: string): informado is MotivoDeRecusa {
  return MOTIVOS_DE_RECUSA.some((motivo) => motivo === informado);
}

export type PedidoDeReserva = {
  readonly servico: ServicoExterno;
  readonly quantidadeOuCusto: number;
  readonly pessoaId?: string;
};

export type ReservaDeConsumo =
  | { readonly liberado: true; readonly reservaId: string | undefined }
  | { readonly liberado: false; readonly motivo: MotivoDeRecusa };

export type ConfirmacaoDeConsumo = {
  readonly reservaId: string;
  readonly quantidadeOuCusto: number;
};
