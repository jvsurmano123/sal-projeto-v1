import type {
  ConfirmacaoDeConsumo,
  PedidoDeReserva,
  ReservaDeConsumo,
  Resultado,
  ServicoExterno,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type EstadoDosServicos = Readonly<Partial<Record<ServicoExterno, boolean>>>;

export type CodigoDeFalhaAoConfirmar =
  'reserva_desconhecida' | 'reserva_ja_confirmada' | 'acima_da_reserva' | 'valor_invalido';

export type ErroAoConfirmar = FalhaDeConexao | { readonly codigo: CodigoDeFalhaAoConfirmar };

export type MedidorDeUso = {
  readonly reservar: (pedido: PedidoDeReserva) => Promise<Resultado<ReservaDeConsumo, FalhaDeConexao>>;
  readonly confirmar: (confirmacao: ConfirmacaoDeConsumo) => Promise<Resultado<null, ErroAoConfirmar>>;
  readonly estado: () => Promise<Resultado<EstadoDosServicos, FalhaDeConexao>>;
};
