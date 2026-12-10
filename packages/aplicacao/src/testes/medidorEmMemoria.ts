import {
  ErroInterno,
  FUSO_UTC,
  falha,
  paraDiaDaFazenda,
  sucesso,
  type ConfirmacaoDeConsumo,
  type MotivoDeRecusa,
  type PedidoDeReserva,
  type ReservaDeConsumo,
  type Resultado,
  type ServicoExterno,
} from '@central/dominio';
import type { Relogio } from '../compartilhado/portas.ts';
import type { ErroAoConfirmar, EstadoDosServicos, MedidorDeUso } from '../servicos-externos/portas.ts';

export type TipoDeLimite = 'reais_por_mes' | 'quantidade_por_dia' | 'quantidade_por_mes' | 'sem_limite';

export type DefinicaoDeServico = {
  readonly ligado: boolean;
  readonly tipoDeLimite: TipoDeLimite;
  readonly limite: number | null;
  readonly limitePorPessoa: number | null;
  readonly somenteNoCliente: boolean;
};

export type ServicoEmMemoria = DefinicaoDeServico & { readonly servico: ServicoExterno };

export type ConsumoEmMemoria = {
  readonly id: string;
  readonly servico: ServicoExterno;
  readonly dia: string;
  readonly mes: string;
  readonly pessoaId: string | undefined;
  quantidade: number;
  custo: number;
  confirmado: boolean;
};

export type MedidorDeUsoEmMemoria = MedidorDeUso & {
  readonly servicos: ReadonlyMap<ServicoExterno, DefinicaoDeServico>;
  readonly consumos: ReadonlyArray<ConsumoEmMemoria>;
};

type FiltroDeConsumo = {
  readonly servico: ServicoExterno;
  readonly dia: string;
  readonly mes: string;
  readonly porDia: boolean;
  readonly emReais: boolean;
  readonly pessoaId?: string;
};

type Decisao = {
  readonly definicao: DefinicaoDeServico;
  readonly consumos: ReadonlyArray<ConsumoEmMemoria>;
  readonly pedido: PedidoDeReserva;
  readonly dia: string;
  readonly mes: string;
};

type EstadoDoMedidor = {
  readonly servicos: ReadonlyMap<ServicoExterno, DefinicaoDeServico>;
  readonly consumos: ConsumoEmMemoria[];
  readonly relogio: Relogio;
};

const CARACTERES_DO_MES = 7;

function somarConsumo(consumos: ReadonlyArray<ConsumoEmMemoria>, filtro: FiltroDeConsumo): number {
  return consumos
    .filter(
      (consumo) =>
        consumo.servico === filtro.servico &&
        (filtro.porDia ? consumo.dia === filtro.dia : consumo.mes === filtro.mes) &&
        (filtro.pessoaId === undefined || consumo.pessoaId === filtro.pessoaId),
    )
    .reduce((soma, consumo) => soma + (filtro.emReais ? consumo.custo : consumo.quantidade), 0);
}

function motivoDoLimite(tipo: TipoDeLimite): MotivoDeRecusa {
  switch (tipo) {
    case 'quantidade_por_dia':
      return 'limite_diario';
    case 'quantidade_por_mes':
      return 'limite_mensal';
    case 'reais_por_mes':
      return 'limite_de_custo';
    case 'sem_limite':
      throw new ErroInterno('serviço sem limite não tem motivo de recusa');
  }
}

function filtroDoServico(decisao: Decisao): FiltroDeConsumo {
  return {
    servico: decisao.pedido.servico,
    dia: decisao.dia,
    mes: decisao.mes,
    porDia: decisao.definicao.tipoDeLimite === 'quantidade_por_dia',
    emReais: decisao.definicao.tipoDeLimite === 'reais_por_mes',
  };
}

function passouDaCotaDaPessoa(decisao: Decisao, filtro: FiltroDeConsumo): boolean {
  const { definicao, pedido } = decisao;
  if (pedido.pessoaId === undefined || definicao.limitePorPessoa === null) return false;
  const daPessoa = somarConsumo(decisao.consumos, { ...filtro, pessoaId: pedido.pessoaId });
  return daPessoa + pedido.quantidadeOuCusto > definicao.limitePorPessoa;
}

function decidirReserva(decisao: Decisao): MotivoDeRecusa | undefined {
  const { definicao, pedido } = decisao;
  if (!definicao.ligado) return 'servico_desligado';
  if (definicao.somenteNoCliente || definicao.tipoDeLimite === 'sem_limite') return undefined;
  const filtro = filtroDoServico(decisao);
  const usado = somarConsumo(decisao.consumos, filtro);
  if (definicao.limite !== null && usado + pedido.quantidadeOuCusto > definicao.limite) {
    return motivoDoLimite(definicao.tipoDeLimite);
  }
  return passouDaCotaDaPessoa(decisao, filtro) ? 'limite_da_pessoa' : undefined;
}

function montarEstado(servicos: ReadonlyMap<ServicoExterno, DefinicaoDeServico>): EstadoDosServicos {
  const estado: Partial<Record<ServicoExterno, boolean>> = {};
  for (const [servico, definicao] of servicos) {
    estado[servico] = definicao.ligado;
  }
  return estado;
}

function definirConsumo(decisao: Decisao, id: string): ConsumoEmMemoria {
  const emReais = decisao.definicao.tipoDeLimite === 'reais_por_mes';
  return {
    id,
    servico: decisao.pedido.servico,
    dia: decisao.dia,
    mes: decisao.mes,
    pessoaId: decisao.pedido.pessoaId,
    quantidade: emReais ? 0 : decisao.pedido.quantidadeOuCusto,
    custo: emReais ? decisao.pedido.quantidadeOuCusto : 0,
    confirmado: false,
  };
}

function reservarNoMedidor(estado: EstadoDoMedidor, pedido: PedidoDeReserva): ReservaDeConsumo {
  const definicao = estado.servicos.get(pedido.servico);
  if (definicao === undefined) throw new ErroInterno(`serviço sem definição: ${pedido.servico}`);
  const dia = paraDiaDaFazenda(estado.relogio.agora(), FUSO_UTC);
  const decisao: Decisao = {
    definicao,
    consumos: estado.consumos,
    pedido,
    dia,
    mes: dia.slice(0, CARACTERES_DO_MES),
  };
  const motivo = decidirReserva(decisao);
  if (motivo !== undefined) return { liberado: false, motivo };
  if (definicao.somenteNoCliente) return { liberado: true, reservaId: undefined };
  const consumo = definirConsumo(decisao, `consumo-${String(estado.consumos.length + 1)}`);
  estado.consumos.push(consumo);
  return { liberado: true, reservaId: consumo.id };
}

function confirmarNoConsumo(
  confirmacao: ConfirmacaoDeConsumo,
  estado: EstadoDoMedidor,
): Resultado<null, ErroAoConfirmar> {
  const consumo = estado.consumos.find((item) => item.id === confirmacao.reservaId);
  if (consumo === undefined) return falha({ codigo: 'reserva_desconhecida' });
  if (consumo.confirmado) return falha({ codigo: 'reserva_ja_confirmada' });
  const emReais = estado.servicos.get(consumo.servico)?.tipoDeLimite === 'reais_por_mes';
  const reservado = emReais ? consumo.custo : consumo.quantidade;
  if (confirmacao.quantidadeOuCusto > reservado) return falha({ codigo: 'acima_da_reserva' });
  consumo.custo = emReais ? confirmacao.quantidadeOuCusto : 0;
  consumo.quantidade = emReais ? 0 : confirmacao.quantidadeOuCusto;
  consumo.confirmado = true;
  return sucesso(null);
}

export function criarMedidorDeUsoEmMemoria(configuracao: {
  readonly servicos: ReadonlyArray<ServicoEmMemoria>;
  readonly relogio: Relogio;
}): MedidorDeUsoEmMemoria {
  const estado: EstadoDoMedidor = {
    servicos: new Map(configuracao.servicos.map((item) => [item.servico, item])),
    consumos: [],
    relogio: configuracao.relogio,
  };

  return {
    servicos: estado.servicos,
    consumos: estado.consumos,
    reservar: (pedido) => Promise.resolve(sucesso(reservarNoMedidor(estado, pedido))),
    confirmar: (confirmacao) =>
      Promise.resolve(
        confirmacao.quantidadeOuCusto < 0
          ? falha({ codigo: 'valor_invalido' })
          : confirmarNoConsumo(confirmacao, estado),
      ),
    estado: () => Promise.resolve(sucesso(montarEstado(estado.servicos))),
  };
}
