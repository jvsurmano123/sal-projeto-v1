import type { PedidoLgpd } from '@central/contratos';
import { DIAS_DO_PRAZO_LGPD } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ErroDoCasoDeUso } from '../falhaDoCasoDeUso.ts';
import type { PedidoAtendido, PedidoLido, ServidorDosPedidosLgpd } from '../pedidosLgpd.ts';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { relogioDoServidor } from './relogio.ts';

const MARCADOR_DA_PESSOA = 'Pessoa anonimizada';
const RESUMO_DA_EXCLUSAO =
  'Dados pessoais anonimizados: nome, e-mail e telefone substituídos pelo marcador e conta do Auth desativada. Os lançamentos ficam com o autor pseudonimizado.';
const RESUMO_DA_COPIA = 'Cópia dos dados da fazenda preparada para entrega ao titular.';
const UM_DIA_EM_MS = 86_400_000;

type Cliente = ReturnType<typeof criarClienteDoServidor>;
type Falha = Resultado<never, ErroDoCasoDeUso>;

function agora(): string {
  return new Date(relogioDoServidor.agora()).toISOString();
}

async function desativarContaDoAuth(ambiente: AmbienteDoServidor, usuarioId: string): Promise<boolean> {
  const cabecalhos = {
    apikey: ambiente.chaveDeServico,
    Authorization: `Bearer ${ambiente.chaveDeServico}`,
    'Content-Type': 'application/json',
  };
  const resposta = await fetch(`${ambiente.urlDoSupabase}/auth/v1/admin/users/${usuarioId}`, {
    method: 'PUT',
    headers: cabecalhos,
    body: JSON.stringify({ ban_duration: '876000h' }),
  });
  return resposta.ok;
}

type Atendimento = { readonly pedidoId: string; readonly usuarioId: string; readonly resumo: string };

async function marcarAtendido(cliente: Cliente, atendimento: Atendimento): Promise<boolean> {
  const concluido = await cliente
    .from('pedido_lgpd')
    .update({
      situacao: 'atendido',
      atendido_em: agora(),
      atendido_por_id: atendimento.usuarioId,
      resumo: atendimento.resumo,
    })
    .eq('id', atendimento.pedidoId)
    .eq('situacao', 'aberto')
    .select('id');
  return concluido.error === null && concluido.data.length > 0;
}

async function ler(cliente: Cliente, pedidoId: string): Promise<Resultado<PedidoLido, ErroDoCasoDeUso>> {
  const pedido = await cliente
    .from('pedido_lgpd')
    .select('fazenda_id, tipo, situacao')
    .eq('id', pedidoId)
    .maybeSingle();
  if (pedido.error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (pedido.data === null) return falha({ codigo: 'pedido_inexistente' });
  const { tipo, situacao, fazenda_id } = pedido.data;
  if (tipo !== 'copia' && tipo !== 'exclusao') return falha({ codigo: 'falha_no_servidor' });
  if (situacao !== 'aberto' && situacao !== 'atendido' && situacao !== 'recusado') {
    return falha({ codigo: 'falha_no_servidor' });
  }
  return sucesso({ fazendaId: fazenda_id, tipo, situacao });
}

async function registrar(
  cliente: Cliente,
  pedido: Extract<PedidoLgpd, { acao: 'registrar' }>,
  usuarioId: string,
): Promise<Resultado<{ pedidoId: string; prazoEm: string }, ErroDoCasoDeUso>> {
  const pedidoId = geradorDeIdDoServidor.gerar();
  const prazoEm = new Date(relogioDoServidor.agora() + DIAS_DO_PRAZO_LGPD * UM_DIA_EM_MS).toISOString();
  const inserido = await cliente
    .from('pedido_lgpd')
    .insert({
      id: pedidoId,
      fazenda_id: pedido.fazendaId,
      titular_id: usuarioId,
      pedido_por_id: usuarioId,
      tipo: pedido.tipo,
      prazo_em: prazoEm,
    })
    .select('id')
    .single();
  if (inserido.error !== null) {
    return falha({ codigo: inserido.error.code === '23505' ? 'pedido_ja_aberto' : 'falha_no_servidor' });
  }
  return sucesso({ pedidoId, prazoEm });
}

function linhaDoPedido(cliente: Cliente, pedidoId: string) {
  return cliente.from('pedido_lgpd').select('tipo, situacao, titular_id, prazo_em').eq('id', pedidoId).maybeSingle();
}

async function atenderExclusao(
  cliente: Cliente,
  ambiente: AmbienteDoServidor,
  pedido: {
    readonly pedidoId: string;
    readonly titularId: string;
    readonly usuarioId: string;
    readonly prazoEm: string;
  },
): Promise<Resultado<PedidoAtendido, ErroDoCasoDeUso>> {
  const anonimizado = await cliente
    .from('usuario')
    .update({ nome: MARCADOR_DA_PESSOA, email: null, telefone: null, ativo: false })
    .eq('id', pedido.titularId);
  if (anonimizado.error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (!(await desativarContaDoAuth(ambiente, pedido.titularId))) return falha({ codigo: 'falha_no_servidor' });
  if (
    !(await marcarAtendido(cliente, {
      pedidoId: pedido.pedidoId,
      usuarioId: pedido.usuarioId,
      resumo: RESUMO_DA_EXCLUSAO,
    }))
  ) {
    return falha({ codigo: 'falha_no_servidor' });
  }
  return sucesso({ pedidoId: pedido.pedidoId, prazoEm: pedido.prazoEm, resumo: RESUMO_DA_EXCLUSAO });
}

async function atender({
  cliente,
  ambiente,
  pedidoId,
  usuarioId,
}: {
  readonly cliente: Cliente;
  readonly ambiente: AmbienteDoServidor;
  readonly pedidoId: string;
  readonly usuarioId: string;
}): Promise<Resultado<PedidoAtendido, ErroDoCasoDeUso>> {
  const pedido = await linhaDoPedido(cliente, pedidoId);
  if (pedido.error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (pedido.data === null) return falha({ codigo: 'pedido_inexistente' });
  if (pedido.data.situacao !== 'aberto') return falha({ codigo: 'pedido_ja_atendido' });
  if (pedido.data.tipo === 'exclusao') {
    return atenderExclusao(cliente, ambiente, {
      pedidoId,
      titularId: pedido.data.titular_id,
      usuarioId,
      prazoEm: pedido.data.prazo_em,
    });
  }
  if (!(await marcarAtendido(cliente, { pedidoId, usuarioId, resumo: RESUMO_DA_COPIA }))) {
    return falha({ codigo: 'falha_no_servidor' });
  }
  return sucesso({ pedidoId, prazoEm: pedido.data.prazo_em, resumo: RESUMO_DA_COPIA });
}

export function criarPedidosLgpd(
  ambiente: AmbienteDoServidor,
): Omit<ServidorDosPedidosLgpd, 'lerUsuarioParaAutorizar' | 'lerPedido'> {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    registrar: (pedido, usuarioId) => registrar(cliente, pedido, usuarioId),
    atender: (pedidoId, usuarioId) => atender({ cliente, ambiente, pedidoId, usuarioId }),
  };
}

export function criarLeitorDePedidoLgpd(ambiente: AmbienteDoServidor): ServidorDosPedidosLgpd['lerPedido'] {
  const cliente = criarClienteDoServidor(ambiente);
  return (pedidoId) => ler(cliente, pedidoId);
}

export type { Falha };
