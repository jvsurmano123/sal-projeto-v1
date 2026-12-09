import {
  ehMotivoDeRecusa,
  ehServicoExterno,
  ErroInterno,
  falha,
  sucesso,
  type ReservaDeConsumo,
  type ServicoExterno,
} from '@central/dominio';
import type { CodigoDeFalhaAoConfirmar, EstadoDosServicos, MedidorDeUso } from '@central/aplicacao';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

const FALHA_AO_CONFIRMAR_PELO_SQLSTATE: Readonly<Record<string, CodigoDeFalhaAoConfirmar>> = {
  P0002: 'reserva_desconhecida',
  '55000': 'reserva_ja_confirmada',
  MD001: 'acima_da_reserva',
  '22023': 'valor_invalido',
};

type LinhaDaReserva = { liberado: boolean; motivo: string | null; reserva_id: string | null };

type LinhaDoEstado = { servico: string | null; ligado: boolean | null };

function montarEstado(linhas: ReadonlyArray<LinhaDoEstado>): EstadoDosServicos {
  const estado: Partial<Record<ServicoExterno, boolean>> = {};
  for (const linha of linhas) {
    if (linha.servico === null || linha.ligado === null) {
      throw new ErroInterno('central.estado_dos_servicos devolveu linha nula');
    }
    if (!ehServicoExterno(linha.servico)) continue;
    estado[linha.servico] = linha.ligado;
  }
  return estado;
}

function linhasRecebidas<T>(recebidas: ReadonlyArray<T> | null): ReadonlyArray<T> {
  return recebidas ?? [];
}

function reservaDaLinha(linha: LinhaDaReserva): ReservaDeConsumo {
  if (linha.liberado) {
    return { liberado: true, reservaId: linha.reserva_id ?? undefined };
  }
  if (linha.motivo === null || !ehMotivoDeRecusa(linha.motivo)) {
    throw new ErroInterno(`motivo de recusa desconhecido: ${String(linha.motivo)}`);
  }
  return { liberado: false, motivo: linha.motivo };
}

export function criarMedidorDeUsoSupabase(cliente: ClienteDoServidor): MedidorDeUso {
  return {
    reservar: async (pedido) => {
      const resposta = await cliente.rpc('reservar_consumo', {
        p_servico: pedido.servico,
        p_quantidade_ou_custo: pedido.quantidadeOuCusto,
        ...(pedido.pessoaId === undefined ? {} : { p_pessoa_id: pedido.pessoaId }),
      });
      if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
      const linha = linhasRecebidas<LinhaDaReserva>(resposta.data)[0];
      if (linha === undefined) throw new ErroInterno('central.reservar_consumo não respondeu');
      return sucesso(reservaDaLinha(linha));
    },
    confirmar: async (confirmacao) => {
      const resposta = await cliente.rpc('confirmar_consumo', {
        p_reserva_id: confirmacao.reservaId,
        p_quantidade_ou_custo: confirmacao.quantidadeOuCusto,
      });
      if (resposta.error === null) return sucesso(null);
      const codigo = FALHA_AO_CONFIRMAR_PELO_SQLSTATE[resposta.error.code];
      return falha(codigo === undefined ? falhaDoSupabase(resposta.status) : { codigo });
    },
    estado: async () => {
      const resposta = await cliente.from('estado_dos_servicos').select('servico, ligado');
      if (resposta.error !== null) return falha(falhaDoSupabase(resposta.status));
      return sucesso(montarEstado(linhasRecebidas<LinhaDoEstado>(resposta.data)));
    },
  };
}
