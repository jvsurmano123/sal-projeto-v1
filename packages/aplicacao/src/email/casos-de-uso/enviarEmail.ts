import { ErroInterno, falha, sucesso, type MensagemDeEmail, type Resultado, type TipoDeEmail } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { MedidorDeUso } from '../../servicos-externos/portas.ts';
import type { EnviadorDeEmail, ErroDeEnvioDeEmail } from '../portas.ts';

export const MARGEM_DO_RESUMO = 20;

export type PedidoDeEmail = MensagemDeEmail & { readonly tipo: TipoDeEmail };

export type EnvioDeEmail =
  { readonly situacao: 'enviado' } | { readonly situacao: 'descartado'; readonly motivo: 'sem_cota' };

export type ErroDeEnviarEmail =
  FalhaDeConexao | ErroDeEnvioDeEmail | { readonly codigo: 'sem_cota' } | { readonly codigo: 'servico_desligado' };

export type DependenciasDoEmail = {
  readonly medidor: MedidorDeUso;
  readonly enviador: EnviadorDeEmail;
};

const QUANTIDADE_DO_ENVIO = 1;

function reservaDoPedido(tipo: TipoDeEmail): number {
  return tipo === 'resumo' ? MARGEM_DO_RESUMO : QUANTIDADE_DO_ENVIO;
}

function descartado(): Resultado<EnvioDeEmail, ErroDeEnviarEmail> {
  return sucesso({ situacao: 'descartado', motivo: 'sem_cota' });
}

function recusaDaReserva(motivo: string): ErroDeEnviarEmail {
  return motivo === 'servico_desligado' ? { codigo: 'servico_desligado' } : { codigo: 'sem_cota' };
}

export function criarEnviarEmail(dependencias: DependenciasDoEmail) {
  return async (pedido: PedidoDeEmail): Promise<Resultado<EnvioDeEmail, ErroDeEnviarEmail>> => {
    const reserva = await dependencias.medidor.reservar({
      servico: 'email',
      quantidadeOuCusto: reservaDoPedido(pedido.tipo),
    });
    if (!reserva.ok) return reserva;
    if (!reserva.valor.liberado) {
      return pedido.tipo === 'resumo' ? descartado() : falha(recusaDaReserva(reserva.valor.motivo));
    }
    const reservaId = reserva.valor.reservaId;
    if (reservaId === undefined) throw new ErroInterno('o e-mail não abriu reserva no medidor');

    const envio = await dependencias.enviador.enviar({
      para: pedido.para,
      assunto: pedido.assunto,
      texto: pedido.texto,
    });
    await dependencias.medidor.confirmar({
      reservaId,
      quantidadeOuCusto: envio.ok ? QUANTIDADE_DO_ENVIO : 0,
    });
    return envio.ok ? sucesso({ situacao: 'enviado' }) : envio;
  };
}
