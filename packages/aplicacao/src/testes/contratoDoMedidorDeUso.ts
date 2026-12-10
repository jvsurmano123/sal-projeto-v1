import type { MedidorDeUso } from '../servicos-externos/portas.ts';

const RESERVA_INEXISTENTE = '00000000-0000-0000-0000-000000000000';

export type CriarMedidorDeUso = () => MedidorDeUso | Promise<MedidorDeUso>;

async function verificarReserva(medidor: MedidorDeUso): Promise<string | undefined> {
  const primeira = await medidor.reservar({ servico: 'email', quantidadeOuCusto: 150 });
  if (!primeira.ok) throw new Error('reservar dentro do limite devia responder');
  if (!primeira.valor.liberado) throw new Error('a primeira reserva devia ser liberada');
  if (typeof primeira.valor.reservaId !== 'string') {
    throw new Error('a reserva liberada devia trazer o id para confirmar depois');
  }
  return primeira.valor.reservaId;
}

async function verificarRecusas(medidor: MedidorDeUso): Promise<void> {
  const barrada = await medidor.reservar({ servico: 'email', quantidadeOuCusto: 60 });
  if (!barrada.ok || barrada.valor.liberado || barrada.valor.motivo !== 'limite_diario') {
    throw new Error('o que passa do limite diário devia ser barrado com o motivo');
  }
  const desligado = await medidor.reservar({ servico: 'ia', quantidadeOuCusto: 1 });
  if (!desligado.ok || desligado.valor.liberado || desligado.valor.motivo !== 'servico_desligado') {
    throw new Error('chave desligada devia recusar com o motivo');
  }
}

async function verificarSoCliente(medidor: MedidorDeUso): Promise<void> {
  const doCliente = await medidor.reservar({ servico: 'sentry', quantidadeOuCusto: 1 });
  if (!doCliente.ok) throw new Error('serviço só cliente devia responder');
  if (!doCliente.valor.liberado) throw new Error('serviço só cliente devia obedecer apenas à chave');
  if (doCliente.valor.reservaId !== undefined) {
    throw new Error('serviço só cliente não devia abrir reserva no servidor');
  }
}

async function verificarRecusaDaConfirmacao(medidor: MedidorDeUso, reservaId: string): Promise<void> {
  const deNovo = await medidor.confirmar({ reservaId, quantidadeOuCusto: 120 });
  if (deNovo.ok || deNovo.erro.codigo !== 'reserva_ja_confirmada') {
    throw new Error('confirmar duas vezes devia falhar com reserva_ja_confirmada');
  }
  const desconhecida = await medidor.confirmar({ reservaId: RESERVA_INEXISTENTE, quantidadeOuCusto: 1 });
  if (desconhecida.ok || desconhecida.erro.codigo !== 'reserva_desconhecida') {
    throw new Error('reserva desconhecida devia falhar com reserva_desconhecida');
  }
}

async function verificarAcimaDaReserva(medidor: MedidorDeUso): Promise<void> {
  const segunda = await medidor.reservar({ servico: 'email', quantidadeOuCusto: 10 });
  if (!segunda.ok || !segunda.valor.liberado || segunda.valor.reservaId === undefined) {
    throw new Error('a segunda reserva de e-mail devia ser liberada');
  }
  const acima = await medidor.confirmar({ reservaId: segunda.valor.reservaId, quantidadeOuCusto: 20 });
  if (acima.ok || acima.erro.codigo !== 'acima_da_reserva') {
    throw new Error('confirmar acima do reservado devia falhar com acima_da_reserva');
  }
  const negativo = await medidor.confirmar({ reservaId: segunda.valor.reservaId, quantidadeOuCusto: -1 });
  if (negativo.ok || negativo.erro.codigo !== 'valor_invalido') {
    throw new Error('confirmar valor negativo devia falhar com valor_invalido, não com acima_da_reserva');
  }
}

async function verificarConfirmacao(medidor: MedidorDeUso, reservaId: string | undefined): Promise<void> {
  if (reservaId === undefined) return;
  const confirmada = await medidor.confirmar({ reservaId, quantidadeOuCusto: 120 });
  if (!confirmada.ok) throw new Error('confirmar o consumo real devia responder');
  await verificarRecusaDaConfirmacao(medidor, reservaId);
  await verificarAcimaDaReserva(medidor);
}

async function verificarEstado(medidor: MedidorDeUso): Promise<void> {
  const estado = await medidor.estado();
  if (!estado.ok) throw new Error('ler a chave dos serviços devia responder');
  if (estado.valor.email !== true) throw new Error('e-mail devia aparecer ligado');
  if (estado.valor.ia !== false) throw new Error('IA devia aparecer desligada');
}

export async function verificarContratoDoMedidorDeUso(criar: CriarMedidorDeUso): Promise<void> {
  const medidor = await criar();
  const reservaId = await verificarReserva(medidor);
  await verificarRecusas(medidor);
  await verificarSoCliente(medidor);
  await verificarConfirmacao(medidor, reservaId);
  await verificarEstado(medidor);
}
