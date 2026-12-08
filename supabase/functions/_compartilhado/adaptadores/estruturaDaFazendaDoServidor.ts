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

const NOME_JA_USADO = '23P01';
const REFERENCIA_DE_OUTRA_FAZENDA = '23503';
const CHAVE_JA_USADA_COM_OUTRO_CONTEUDO = '23505';
const REGRA_RECUSADA = '23514';
const SEM_PERMISSAO = '42501';

function erroDoCodigo(status: number, codigo: string | undefined): ErroDaEstrutura {
  if (codigo === NOME_JA_USADO) return { codigo: 'nome_repetido' };
  if (codigo === REFERENCIA_DE_OUTRA_FAZENDA) return { codigo: 'referencia_de_outra_fazenda' };
  if (codigo === CHAVE_JA_USADA_COM_OUTRO_CONTEUDO) return { codigo: 'chave_reutilizada' };
  if (codigo === REGRA_RECUSADA) return { codigo: 'regra_recusada' };
  if (codigo === SEM_PERMISSAO) return { codigo: 'sem_permissao' };
  return status === 401 || status === 403 ? { codigo: 'sem_permissao' } : { codigo: 'falha_no_servidor' };
}

function argumentosDaInativacao(pedido: ComandoDeInativacao, servidor: PedidoDaEstruturaNoServidor) {
  const prefixo =
    pedido.tipo === 'inativar_sistema_de_terminacao' ? 'p_sistema_id' : `p_${pedido.tipo.replace('inativar_', '')}_id`;
  return {
    [prefixo]: servidor.id,
    p_fazenda_id: pedido.fazendaId,
    p_autor_id: servidor.autorId,
  };
}

function argumentosDaGravacao(pedido: ComandoDeGravacao, servidor: PedidoDaEstruturaNoServidor) {
  const base = {
    p_fazenda_id: pedido.fazendaId,
    p_nome: pedido.nome,
    p_novo: pedido.modo === 'criar',
    p_autor_id: servidor.autorId,
  };
  if (pedido.tipo === 'salvar_sistema_de_terminacao') return { p_sistema_id: servidor.id, ...base };
  if (pedido.tipo === 'salvar_curral') {
    return {
      p_curral_id: servidor.id,
      p_retiro_id: pedido.retiroId,
      p_sistema_id: pedido.sistemaDeTerminacaoId,
      ...base,
    };
  }
  if (pedido.tipo === 'salvar_pluviometro')
    return { p_pluviometro_id: servidor.id, p_retiro_id: pedido.retiroId, ...base };
  const pastoId = pedido.local.local === 'pasto' ? pedido.local.pastoId : null;
  const curralId = pedido.local.local === 'curral' ? pedido.local.curralId : null;
  return {
    p_cocho_id: servidor.id,
    p_pasto_id: pastoId,
    p_curral_id: curralId,
    p_principal: pedido.principal,
    ...base,
  };
}

type ComandoDaEstrutura = PedidoDaEstrutura['comando'];
type ComandoDeInativacao = Extract<ComandoDaEstrutura, { tipo: `inativar_${string}` }>;
type ComandoDeGravacao = Extract<ComandoDaEstrutura, { tipo: `salvar_${string}` }>;

function ehInativacao(pedido: ComandoDaEstrutura): pedido is ComandoDeInativacao {
  return pedido.tipo.startsWith('inativar_');
}

function nomeDaFuncao(pedido: ComandoDaEstrutura): string {
  return pedido.tipo;
}

function executar(cliente: ClienteDoServidor) {
  return async (servidor: PedidoDaEstruturaNoServidor): Promise<Resultado<ItemDaEstruturaGravado, ErroDaEstrutura>> => {
    const { pedido } = servidor;
    const argumentos = ehInativacao(pedido)
      ? argumentosDaInativacao(pedido, servidor)
      : argumentosDaGravacao(pedido, servidor);
    const chamada = await cliente.rpc(nomeDaFuncao(pedido), argumentos);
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
} {
  const cliente = criarClienteDoServidor(ambiente);
  return {
    estrutura: { executar: executar(cliente) },
    capatazes: { lerPessoas: lerPessoas(cliente), definir: definir(cliente) },
  };
}
