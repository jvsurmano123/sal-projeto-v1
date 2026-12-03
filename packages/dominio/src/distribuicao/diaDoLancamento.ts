import {
  autorizar,
  type FazendaParaAutorizar,
  type RecusaNaFazenda,
  type UsuarioParaAutorizar,
} from '../autorizacao/autorizar.ts';
import { ehDepoisDe, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type ModoDoLancamento = 'hoje' | 'retroativo';

export type PedidoDoDiaDoLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazenda: FazendaParaAutorizar;
  readonly retiroId: string;
  readonly modo: ModoDoLancamento;
  readonly diaDoFato: DiaDaFazenda;
  readonly hojeNaFazenda: DiaDaFazenda;
};

export type ErroDoDiaDoLancamento =
  | RecusaNaFazenda
  | {
      readonly codigo: 'dia_do_fato_fora_de_hoje';
      readonly diaDoFato: DiaDaFazenda;
      readonly hojeNaFazenda: DiaDaFazenda;
    }
  | { readonly codigo: 'dia_do_fato_no_futuro'; readonly diaDoFato: DiaDaFazenda; readonly hojeNaFazenda: DiaDaFazenda }
  | { readonly codigo: 'retroativo_sem_dia_passado'; readonly hojeNaFazenda: DiaDaFazenda };

function validarDeHoje(pedido: PedidoDoDiaDoLancamento): Resultado<DiaDaFazenda, ErroDoDiaDoLancamento> {
  const { diaDoFato, hojeNaFazenda } = pedido;
  const autorizado = autorizar(
    pedido.usuario,
    { tipo: 'lancar_distribuicao', retiroId: pedido.retiroId },
    pedido.fazenda,
  );
  if (!autorizado.ok) return autorizado;
  if (diaDoFato !== hojeNaFazenda) return falha({ codigo: 'dia_do_fato_fora_de_hoje', diaDoFato, hojeNaFazenda });
  return sucesso(diaDoFato);
}

function validarRetroativo(pedido: PedidoDoDiaDoLancamento): Resultado<DiaDaFazenda, ErroDoDiaDoLancamento> {
  const { diaDoFato, hojeNaFazenda } = pedido;
  const autorizado = autorizar(pedido.usuario, { tipo: 'lancar_distribuicao_retroativa' }, pedido.fazenda);
  if (!autorizado.ok) return autorizado;
  if (ehDepoisDe(diaDoFato, hojeNaFazenda)) return falha({ codigo: 'dia_do_fato_no_futuro', diaDoFato, hojeNaFazenda });
  if (diaDoFato === hojeNaFazenda) return falha({ codigo: 'retroativo_sem_dia_passado', hojeNaFazenda });
  return sucesso(diaDoFato);
}

export function validarDiaDoLancamento(
  pedido: PedidoDoDiaDoLancamento,
): Resultado<DiaDaFazenda, ErroDoDiaDoLancamento> {
  return pedido.modo === 'hoje' ? validarDeHoje(pedido) : validarRetroativo(pedido);
}
