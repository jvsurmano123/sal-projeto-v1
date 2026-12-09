import type { PedidoLgpd } from '@central/contratos';
import { DIAS_DO_PRAZO_LGPD } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ErroDoCasoDeUso } from '../falhaDoCasoDeUso.ts';
import type { PedidoAtendido, PedidoLido, ServidorDosPedidosLgpd } from '../pedidosLgpd.ts';
import type { AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { geradorDeIdDoServidor } from './ids.ts';
import { relogioDoServidor } from './relogio.ts';

const RESUMO_DA_EXCLUSAO =
  'Dados pessoais anonimizados: nome, e-mail e telefone substituídos pelo marcador, convites anonimizados e conta do Auth desativada. Os lançamentos ficam com o autor pseudonimizado.';
const UM_DIA_EM_MS = 86_400_000;

type Cliente = ReturnType<typeof criarClienteDoServidor>;
type Falha = Resultado<never, ErroDoCasoDeUso>;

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

async function ehPessoaDaFazenda(cliente: Cliente, usuarioId: string, fazendaId: string): Promise<boolean> {
  const usuario = await cliente.from('usuario').select('tipo').eq('id', usuarioId).maybeSingle();
  if (usuario.error !== null || usuario.data === null || usuario.data.tipo !== 'fazenda') return false;
  const vinculo = await cliente
    .from('vinculo_fazenda')
    .select('id')
    .eq('usuario_id', usuarioId)
    .eq('fazenda_id', fazendaId)
    .in('papel_vinculo', ['usuario_fazenda', 'dono_cliente']);
  return vinculo.error === null && vinculo.data.length > 0;
}

async function registrar(
  cliente: Cliente,
  pedido: Extract<PedidoLgpd, { acao: 'registrar' }>,
  usuarioId: string,
): Promise<Resultado<{ pedidoId: string; prazoEm: string }, ErroDoCasoDeUso>> {
  if (!(await ehPessoaDaFazenda(cliente, usuarioId, pedido.fazendaId))) return falha({ codigo: 'titular_invalido' });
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

async function reescreverContaDoAuth(ambiente: AmbienteDoServidor, usuarioId: string): Promise<boolean> {
  const cabecalhos = {
    apikey: ambiente.chaveDeServico,
    Authorization: `Bearer ${ambiente.chaveDeServico}`,
    'Content-Type': 'application/json',
  };
  const resposta = await fetch(`${ambiente.urlDoSupabase}/auth/v1/admin/users/${usuarioId}`, {
    method: 'PUT',
    headers: cabecalhos,
    body: JSON.stringify({
      email: `anonimizado+${usuarioId}@invalido.local`,
      phone: '',
      user_metadata: {},
      ban_duration: '876000h',
    }),
  });
  return resposta.ok;
}

function falhaDaRpc(codigo: string | undefined): ErroDoCasoDeUso {
  if (codigo === 'restrict_violation') return { codigo: 'pedido_ja_atendido' };
  if (codigo === 'no_data_found') return { codigo: 'pedido_inexistente' };
  return { codigo: 'falha_no_servidor' };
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
  if (pedido.data.tipo !== 'exclusao') return falha({ codigo: 'copia_ainda_indisponivel' });
  if (!(await reescreverContaDoAuth(ambiente, pedido.data.titular_id))) return falha({ codigo: 'falha_no_servidor' });
  const anonimizado = await cliente.rpc('anonimizar_titular', {
    p_pedido_id: pedidoId,
    p_atendente_id: usuarioId,
  });
  if (anonimizado.error !== null) return falha(falhaDaRpc(anonimizado.error.code));
  return sucesso({ pedidoId, prazoEm: pedido.data.prazo_em, resumo: RESUMO_DA_EXCLUSAO });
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
