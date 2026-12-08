import type { ConfirmacaoDeConsumo, PedidoDeReserva, ReservaDeConsumo, ServicoExterno } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type EstadoDosServicos = Readonly<Partial<Record<ServicoExterno, boolean>>>;

export type MedidorDeUso = {
  readonly reservar: (pedido: PedidoDeReserva) => Promise<Resultado<ReservaDeConsumo, FalhaDeConexao>>;
  readonly confirmar: (confirmacao: ConfirmacaoDeConsumo) => Promise<Resultado<null, FalhaDeConexao>>;
  readonly estado: () => Promise<Resultado<EstadoDosServicos, FalhaDeConexao>>;
};
