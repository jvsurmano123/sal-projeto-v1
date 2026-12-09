import type { CapatazesGravados, ItemDaEstruturaGravado, PedidoDaEstrutura } from '@central/contratos';
import { falha, sucesso, type PessoaNaFazendaParaCapataz, type Resultado } from '@central/dominio';
import type {
  ErroDaEstrutura,
  PedidoDaEstruturaNoServidor,
  ServidorDaEstrutura,
  ServidorDosCapatazes,
} from '../estruturaDaFazenda.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';

const NOME_JA_USADO = '23P01';
const REFERENCIA_DE_OUTRA_FAZENDA = '23503';
const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';
const REGRA_RECUSADA = '23514';
const SEM_PERMISSAO = '42501';

type Comando = PedidoDaEstrutura['comando'];
type ComandoDeGravacao = Extract<Comando, { tipo: `salvar_${string}` }>;
type ComandoDeInativacao = Extract<Comando, { tipo: `inativar_${string}` }>;

function erroDoCodigo(status: number, codigo: string | undefined): ErroDaEstrutura {
  if (codigo === NOME_JA_USADO) return { codigo: 'nome_repetido' };
  if (codigo === REFERENCIA_DE_OUTRA_FAZENDA) return { codigo: 'referencia_de_outra_fazenda' };
  if (codigo === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO) return { codigo: 'chave_reutilizada' };
  if (codigo === REGRA_RECUSADA) return { codigo: 'regra_recusada' };
  if (codigo === SEM_PERMISSAO) return { codigo: 'sem_permissao' };
  return status === 401 || status === 403 ? { codigo: 'sem_permissao' } : { codigo: 'falha_no_servidor' };
}

function ehGravacao(comando: Comando): comando is ComandoDeGravacao {
  return comando.tipo.startsWith('salvar_');
}

function baseDaGravacao(comando: ComandoDeGravacao, servidor: PedidoDaEstruturaNoServidor) {
  return {
    p_fazenda_id: comando.fazendaId,
    p_nome: comando.nome,
    p_novo: comando.modo === 'criar',
    p_autor_id: servidor.autorId,
  };
}

async function gravar(cliente: ClienteDoServidor, servidor: PedidoDaEstruturaNoServidor, comando: ComandoDeGravacao) {
  const base = baseDaGravacao(comando, servidor);
  switch (comando.tipo) {
    case 'salvar_sistema_de_terminacao':
      return await cliente.rpc('guardar_sistema_de_terminacao', { p_sistema_id: servidor.id, ...base });
    case 'salvar_curral':
      return await cliente.rpc('guardar_curral', {
        p_curral_id: servidor.id,
        p_retiro_id: comando.retiroId,
        ...(comando.sistemaDeTerminacaoId === null ? {} : { p_sistema_id: comando.sistemaDeTerminacaoId }),
        ...base,
      });
    case 'salvar_pluviometro':
      return await cliente.rpc('guardar_pluviometro', {
        p_pluviometro_id: servidor.id,
        p_retiro_id: comando.retiroId,
        ...base,
      });
    case 'salvar_cocho':
      return await cliente.rpc('guardar_cocho', {
        p_cocho_id: servidor.id,
        p_pasto_id: comando.pastoId,
        p_principal: comando.principal,
        ...base,
      });
  }
}

async function inativar(
  cliente: ClienteDoServidor,
  servidor: PedidoDaEstruturaNoServidor,
  comando: ComandoDeInativacao,
) {
  const base = { p_fazenda_id: comando.fazendaId, p_autor_id: servidor.autorId };
  switch (comando.tipo) {
    case 'inativar_sistema_de_terminacao':
      return await cliente.rpc('inativar_sistema_de_terminacao', { p_sistema_id: servidor.id, ...base });
    case 'inativar_curral':
      return await cliente.rpc('inativar_curral', { p_curral_id: servidor.id, ...base });
    case 'inativar_cocho':
      return await cliente.rpc('inativar_cocho', { p_cocho_id: servidor.id, ...base });
    case 'inativar_pluviometro':
      return await cliente.rpc('inativar_pluviometro', { p_pluviometro_id: servidor.id, ...base });
  }
}

function executar(cliente: ClienteDoServidor) {
  return async (servidor: PedidoDaEstruturaNoServidor): Promise<Resultado<ItemDaEstruturaGravado, ErroDaEstrutura>> => {
    const chamada = ehGravacao(servidor.pedido)
      ? await gravar(cliente, servidor, servidor.pedido)
      : await inativar(cliente, servidor, servidor.pedido);
    if (chamada.error !== null) return falha(erroDoCodigo(chamada.status, chamada.error.code));
    return sucesso({ id: servidor.id });
  };
}

function lerPessoas(cliente: ClienteDoServidor) {
  return async (fazendaId: string): Promise<Resultado<ReadonlyArray<PessoaNaFazendaParaCapataz>, ErroDaEstrutura>> => {
    const { data, error, status } = await cliente
      .from('usuario_fazenda')
      .select('usuario_id, perfil, ativo')
      .eq('fazenda_id', fazendaId);
    if (error !== null) return falha(erroDoCodigo(status, error.code));
    return sucesso(data.map((linha) => ({ usuarioId: linha.usuario_id, perfil: linha.perfil, ativo: linha.ativo })));
  };
}

function definir(cliente: ClienteDoServidor) {
  return async (pedido: Parameters<ServidorDosCapatazes['definir']>[0]) => {
    const chamada = await cliente.rpc('definir_capatazes_do_retiro', {
      p_retiro_id: pedido.retiroId,
      p_fazenda_id: pedido.fazendaId,
      p_usuario_ids: [...pedido.usuarioIds],
      p_autor_id: pedido.autorId,
    });
    if (chamada.error !== null) return falha(erroDoCodigo(chamada.status, chamada.error.code));
    const gravado: CapatazesGravados = { id: pedido.retiroId, usuarioIds: [...pedido.usuarioIds] };
    return sucesso(gravado);
  };
}

export function comporEstrutura(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): {
  readonly estrutura: ServidorDaEstrutura;
  readonly capatazes: ServidorDosCapatazes;
  readonly lerUsuarioParaAutorizar: ReturnType<typeof criarLeitorDoUsuarioSupabase>;
} {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    estrutura: { executar: executar(cliente) },
    capatazes: { lerPessoas: lerPessoas(cliente), definir: definir(cliente) },
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
  };
}
