import type { PedidoLgpd } from '@central/contratos';
import { DIAS_DO_PRAZO_LGPD } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ErroDoCasoDeUso } from '../falhaDoCasoDeUso.ts';
import type { ContaDoAuthAdmin, PedidoAtendido, PedidoLido, ServidorDosPedidosLgpd } from '../pedidosLgpd.ts';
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
    .select('fazenda_id, titular_id, tipo, situacao')
    .eq('id', pedidoId)
    .maybeSingle();
  if (pedido.error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (pedido.data === null) return falha({ codigo: 'pedido_inexistente' });
  const { tipo, situacao, fazenda_id, titular_id } = pedido.data;
  if (tipo !== 'copia' && tipo !== 'exclusao') return falha({ codigo: 'falha_no_servidor' });
  if (situacao !== 'aberto' && situacao !== 'atendido' && situacao !== 'recusado') {
    return falha({ codigo: 'falha_no_servidor' });
  }
  return sucesso({ fazendaId: fazenda_id, titularId: titular_id, tipo, situacao });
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
  return cliente
    .from('pedido_lgpd')
    .select('tipo, situacao, titular_id, prazo_em, fazenda_id, banco_anonimizado_em')
    .eq('id', pedidoId)
    .maybeSingle();
}

type ContaDoAuth = {
  readonly user_metadata: Readonly<Record<string, unknown>>;
  readonly app_metadata: Readonly<Record<string, unknown>>;
};

const CHAVES_DO_SISTEMA = ['provider', 'providers'];

function cabecalhosDaApi(ambiente: AmbienteDoServidor) {
  return {
    apikey: ambiente.chaveDeServico,
    Authorization: `Bearer ${ambiente.chaveDeServico}`,
    'Content-Type': 'application/json',
  };
}

export function corpoDaAnonimizacao(conta: ContaDoAuth, usuarioId: string) {
  const vazias = (chaves: ReadonlyArray<string>): Record<string, null> =>
    Object.fromEntries(chaves.map((chave) => [chave, null]));
  return {
    email: `anonimizado+${usuarioId}@invalido.local`,
    user_metadata: vazias(Object.keys(conta.user_metadata)),
    app_metadata: vazias(Object.keys(conta.app_metadata).filter((chave) => !CHAVES_DO_SISTEMA.includes(chave))),
    ban_duration: '876000h',
  };
}

function metadados(corpo: unknown, chave: string): Readonly<Record<string, unknown>> {
  if (typeof corpo !== 'object' || corpo === null || !(chave in corpo)) return {};
  const valor: unknown = Reflect.get(corpo, chave);
  return typeof valor === 'object' && valor !== null ? Object.fromEntries(Object.entries(valor)) : {};
}

async function lerContaDoAuth(ambiente: AmbienteDoServidor, usuarioId: string): Promise<ContaDoAuth | null> {
  const resposta = await fetch(`${ambiente.urlDoSupabase}/auth/v1/admin/users/${usuarioId}`, {
    headers: cabecalhosDaApi(ambiente),
  });
  if (!resposta.ok) return null;
  const corpo: unknown = await resposta.json();
  return { user_metadata: metadados(corpo, 'user_metadata'), app_metadata: metadados(corpo, 'app_metadata') };
}

export function criarContaDoAuthHttp(ambiente: AmbienteDoServidor): ContaDoAuthAdmin {
  return {
    reescrever: async (usuarioId) => {
      const conta = await lerContaDoAuth(ambiente, usuarioId);
      if (conta === null) return false;
      const resposta = await fetch(`${ambiente.urlDoSupabase}/auth/v1/admin/users/${usuarioId}`, {
        method: 'PUT',
        headers: cabecalhosDaApi(ambiente),
        body: JSON.stringify(corpoDaAnonimizacao(conta, usuarioId)),
      });
      if (!resposta.ok) return false;
      const saida = await fetch(`${ambiente.urlDoSupabase}/auth/v1/admin/users/${usuarioId}/logout`, {
        method: 'POST',
        headers: cabecalhosDaApi(ambiente),
      });
      return saida.ok;
    },
  };
}

function falhaDaRpc(codigo: string | undefined): ErroDoCasoDeUso {
  if (codigo === 'restrict_violation') return { codigo: 'pedido_ja_atendido' };
  if (codigo === 'no_data_found') return { codigo: 'pedido_inexistente' };
  if (codigo === 'check_violation') return { codigo: 'copia_ainda_indisponivel' };
  if (codigo === 'LG001') return { codigo: 'titular_invalido' };
  if (codigo === 'LG002') return { codigo: 'acao_fora_do_perfil' };
  if (codigo === 'LG003') return { codigo: 'falha_no_servidor' };
  return { codigo: 'falha_no_servidor' };
}

async function ehAdminAtivoDaFazenda(cliente: Cliente, usuarioId: string, fazendaId: string): Promise<boolean> {
  const admin = await cliente
    .from('usuario_fazenda')
    .select('id')
    .eq('usuario_id', usuarioId)
    .eq('fazenda_id', fazendaId)
    .eq('perfil', 'admin')
    .eq('ativo', true);
  if (admin.error === null && admin.data.length > 0) return true;
  const dono = await cliente
    .from('vinculo_fazenda')
    .select('id')
    .eq('usuario_id', usuarioId)
    .eq('fazenda_id', fazendaId)
    .eq('papel_vinculo', 'dono_cliente');
  return dono.error === null && dono.data.length > 0;
}

async function titularValido(cliente: Cliente, titularId: string, fazendaId: string): Promise<boolean> {
  const usuario = await cliente.from('usuario').select('tipo').eq('id', titularId).maybeSingle();
  if (usuario.error !== null || usuario.data === null || usuario.data.tipo !== 'fazenda') return false;
  const vinculo = await cliente
    .from('vinculo_fazenda')
    .select('id')
    .eq('usuario_id', titularId)
    .eq('fazenda_id', fazendaId)
    .in('papel_vinculo', ['usuario_fazenda', 'dono_cliente']);
  return vinculo.error === null && vinculo.data.length > 0;
}

type PedidoEmAberto = NonNullable<Awaited<ReturnType<typeof linhaDoPedido>>['data']>;

async function empecilhoParaAtender(
  cliente: Cliente,
  pedido: PedidoEmAberto,
  usuarioId: string,
): Promise<ErroDoCasoDeUso | null> {
  if (pedido.banco_anonimizado_em === null && !(await titularValido(cliente, pedido.titular_id, pedido.fazenda_id))) {
    return { codigo: 'titular_invalido' };
  }
  if (pedido.titular_id === usuarioId) return { codigo: 'acao_fora_do_perfil' };
  if (!(await ehAdminAtivoDaFazenda(cliente, usuarioId, pedido.fazenda_id))) {
    return { codigo: 'acao_fora_do_perfil' };
  }
  return null;
}

async function pedidoProntoParaAnonimizar(
  cliente: Cliente,
  usuarioId: string,
  pedidoId: string,
): Promise<Resultado<PedidoEmAberto, ErroDoCasoDeUso>> {
  const pedido = await linhaDoPedido(cliente, pedidoId);
  if (pedido.error !== null) return falha({ codigo: 'falha_no_servidor' });
  if (pedido.data === null) return falha({ codigo: 'pedido_inexistente' });
  if (pedido.data.situacao !== 'aberto' && pedido.data.situacao !== 'atendido') {
    return falha({ codigo: 'pedido_ja_atendido' });
  }
  if (pedido.data.tipo !== 'exclusao') return falha({ codigo: 'copia_ainda_indisponivel' });
  const empecilho = await empecilhoParaAtender(cliente, pedido.data, usuarioId);
  if (empecilho !== null) return falha(empecilho);
  return sucesso(pedido.data);
}

async function etapaDoBanco(cliente: Cliente, pedidoId: string, usuarioId: string): Promise<ErroDoCasoDeUso | null> {
  const resposta = await cliente.rpc('anonimizar_titular', { p_pedido_id: pedidoId, p_atendente_id: usuarioId });
  return resposta.error === null ? null : falhaDaRpc(resposta.error.code);
}

async function concluirNoBanco(cliente: Cliente, pedidoId: string, usuarioId: string): Promise<ErroDoCasoDeUso | null> {
  const resposta = await cliente.rpc('concluir_pedido_lgpd', { p_pedido_id: pedidoId, p_atendente_id: usuarioId });
  return resposta.error === null ? null : falhaDaRpc(resposta.error.code);
}

async function atender({
  cliente,
  conta,
  pedidoId,
  usuarioId,
}: {
  readonly cliente: Cliente;
  readonly conta: ContaDoAuthAdmin;
  readonly pedidoId: string;
  readonly usuarioId: string;
}): Promise<Resultado<PedidoAtendido, ErroDoCasoDeUso>> {
  const pedido = await pedidoProntoParaAnonimizar(cliente, usuarioId, pedidoId);
  if (!pedido.ok) return pedido;
  if (pedido.valor.situacao === 'atendido') {
    return sucesso({ pedidoId, prazoEm: pedido.valor.prazo_em, resumo: RESUMO_DA_EXCLUSAO });
  }
  if (pedido.valor.banco_anonimizado_em === null) {
    const erro = await etapaDoBanco(cliente, pedidoId, usuarioId);
    if (erro !== null) return falha(erro);
  }
  if (!(await conta.reescrever(pedido.valor.titular_id))) return falha({ codigo: 'falha_no_servidor' });
  const erroAoConcluir = await concluirNoBanco(cliente, pedidoId, usuarioId);
  if (erroAoConcluir !== null) return falha(erroAoConcluir);
  return sucesso({ pedidoId, prazoEm: pedido.valor.prazo_em, resumo: RESUMO_DA_EXCLUSAO });
}

export function criarPedidosLgpd(
  ambiente: AmbienteDoServidor,
  conta: ContaDoAuthAdmin = criarContaDoAuthHttp(ambiente),
): Omit<ServidorDosPedidosLgpd, 'lerUsuarioParaAutorizar' | 'lerPedido'> {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    registrar: (pedido, usuarioId) => registrar(cliente, pedido, usuarioId),
    atender: (pedidoId, usuarioId) => atender({ cliente, conta, pedidoId, usuarioId }),
  };
}

export function criarLeitorDePedidoLgpd(ambiente: AmbienteDoServidor): ServidorDosPedidosLgpd['lerPedido'] {
  const cliente = criarClienteDoServidor(ambiente);
  return (pedidoId) => ler(cliente, pedidoId);
}

export type { Falha };
