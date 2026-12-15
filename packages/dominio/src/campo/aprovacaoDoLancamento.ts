import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { paraInstante, type Instante } from '../compartilhado/datas.ts';
import { retiroDoPasto } from './apoio.ts';
import type { TransferenciaPendente } from './transferenciaPendente.ts';
import type { LancamentoDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';

export const DIAS_PARA_O_GERENTE_RECEBER = 2;

const MILISSEGUNDOS_POR_DIA = 86_400_000;

export type ErroDaAprovacao =
  | { readonly codigo: 'nao_pode_decidir_o_proprio_lancamento' }
  | { readonly codigo: 'transferencia_so_pelo_capataz_do_destino' }
  | { readonly codigo: 'transferencia_para_retiro_sem_capataz' }
  | { readonly codigo: 'transferencia_antes_dos_dois_dias' }
  | { readonly codigo: 'transferencia_sem_retiro_de_destino' }
  | { readonly codigo: 'compra_venda_abate_so_admin_ou_dono' }
  | { readonly codigo: 'ajuste_de_estoque_so_gerente_ou_dono' }
  | { readonly codigo: 'acao_desligada_para_o_usuario' }
  | { readonly codigo: 'lancamento_sem_aprovacao' }
  | { readonly codigo: 'revisao_so_por_admin_ou_consultor' };

type ContextoDaTransferencia = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pacote: PacoteDoCampo;
  readonly gravadoEm: Instante | null;
  readonly agora: Instante;
};

type Contexto = ContextoDaTransferencia & {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
};

function vinculosNaFazenda(usuario: UsuarioParaAutorizar, fazendaId: string) {
  return usuario.vinculos.filter((vinculo) => vinculo.fazendaId === fazendaId);
}

function ehDono(usuario: UsuarioParaAutorizar, fazendaId: string): boolean {
  return vinculosNaFazenda(usuario, fazendaId).some((vinculo) => vinculo.papel === 'dono_cliente');
}

function ehDonoOuAdmin(usuario: UsuarioParaAutorizar, fazendaId: string): boolean {
  return ehDono(usuario, fazendaId) || perfilDaFazenda(usuario, fazendaId) === 'admin';
}

function perfilDaFazenda(usuario: UsuarioParaAutorizar, fazendaId: string) {
  const vinculo = vinculosNaFazenda(usuario, fazendaId).find((item) => item.papel === 'usuario_fazenda');
  return vinculo === undefined ? undefined : vinculo.perfil;
}

function ehCapatazDoRetiro(usuario: UsuarioParaAutorizar, fazendaId: string, retiroId: string): boolean {
  return vinculosNaFazenda(usuario, fazendaId).some(
    (vinculo) =>
      vinculo.papel === 'usuario_fazenda' && vinculo.perfil === 'capataz' && vinculo.retiros.includes(retiroId),
  );
}

function retiroDeDestino(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo): string | undefined {
  if (lancamento.tipo !== 'transferencia') return undefined;
  const pastoId = lancamento.payload.destinos[0]?.pastoId;
  return pastoId === undefined ? undefined : retiroDoPasto(pacote, pastoId);
}

function destinoTemCapataz(pacote: PacoteDoCampo, retiroId: string): boolean {
  return pacote.capatazes.some((capataz) => capataz.retiros.includes(retiroId));
}

export function passaramOsDiasDeEspera(gravadoEm: Instante | null, agora: Instante): boolean {
  return gravadoEm !== null && agora - gravadoEm >= DIAS_PARA_O_GERENTE_RECEBER * MILISSEGUNDOS_POR_DIA;
}

function recebeSemCapataz(contexto: ContextoDaTransferencia): Resultado<null, ErroDaAprovacao> {
  const { usuario, fazendaId } = contexto;
  const podeReceber = ehDonoOuAdmin(usuario, fazendaId) || perfilDaFazenda(usuario, fazendaId) === 'gerente';
  return podeReceber ? sucesso(null) : falha({ codigo: 'transferencia_para_retiro_sem_capataz' });
}

function recebeComCapataz(contexto: ContextoDaTransferencia, retiroId: string): Resultado<null, ErroDaAprovacao> {
  const { usuario, fazendaId, gravadoEm, agora } = contexto;
  if (ehCapatazDoRetiro(usuario, fazendaId, retiroId)) return sucesso(null);
  if (!ehDonoOuAdmin(usuario, fazendaId) && perfilDaFazenda(usuario, fazendaId) !== 'gerente') {
    return falha({ codigo: 'transferencia_so_pelo_capataz_do_destino' });
  }
  return passaramOsDiasDeEspera(gravadoEm, agora)
    ? sucesso(null)
    : falha({ codigo: 'transferencia_antes_dos_dois_dias' });
}

function conferirTransferencia(contexto: Contexto): Resultado<null, ErroDaAprovacao> {
  const { pacote, lancamento } = contexto;
  const retiroId = retiroDeDestino(pacote, lancamento);
  if (retiroId === undefined) return falha({ codigo: 'transferencia_sem_retiro_de_destino' });
  return destinoTemCapataz(pacote, retiroId) ? recebeComCapataz(contexto, retiroId) : recebeSemCapataz(contexto);
}

export type TipoDecididoPeloDono = 'compra' | 'venda' | 'abate' | 'estoque_ajuste';

function excecaoDeAprovar(usuario: UsuarioParaAutorizar, fazendaId: string): 'liga' | 'desliga' | undefined {
  const estados = vinculosNaFazenda(usuario, fazendaId).map((vinculo) =>
    vinculo.papel === 'usuario_fazenda' ? vinculo.excecoes?.aprovar : undefined,
  );
  if (estados.includes('desliga')) return 'desliga';
  return estados.includes('liga') ? 'liga' : undefined;
}

function decidePeloPerfil(
  usuario: UsuarioParaAutorizar,
  fazendaId: string,
  tipo: TipoDecididoPeloDono,
): Resultado<null, ErroDaAprovacao> {
  if (tipo !== 'estoque_ajuste') {
    return ehDonoOuAdmin(usuario, fazendaId) ? sucesso(null) : falha({ codigo: 'compra_venda_abate_so_admin_ou_dono' });
  }
  return ehDonoOuAdmin(usuario, fazendaId) || perfilDaFazenda(usuario, fazendaId) === 'gerente'
    ? sucesso(null)
    : falha({ codigo: 'ajuste_de_estoque_so_gerente_ou_dono' });
}

export function conferirQuemDecideOLancamento(pedido: {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly tipo: TipoDecididoPeloDono;
  readonly autorId: string;
}): Resultado<null, ErroDaAprovacao> {
  const { usuario, fazendaId, tipo, autorId } = pedido;
  if (autorId === usuario.id) return falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' });
  const excecao = excecaoDeAprovar(usuario, fazendaId);
  if (excecao === 'desliga') return falha({ codigo: 'acao_desligada_para_o_usuario' });
  if (excecao === 'liga') return sucesso(null);
  return decidePeloPerfil(usuario, fazendaId, tipo);
}

function conferirPorTipo(contexto: Contexto): Resultado<null, ErroDaAprovacao> {
  const { usuario, fazendaId, autorId, lancamento } = contexto;
  const { tipo } = lancamento;
  if (tipo === 'compra' || tipo === 'venda' || tipo === 'abate' || tipo === 'estoque_ajuste') {
    return conferirQuemDecideOLancamento({ usuario, fazendaId, tipo, autorId });
  }
  if (tipo === 'transferencia') return conferirTransferencia(contexto);
  return falha({ codigo: 'lancamento_sem_aprovacao' });
}

function instanteDoSincronizado(valor: string | undefined): Instante | null {
  if (valor === undefined) return null;
  const milissegundos = Date.parse(valor);
  return Number.isNaN(milissegundos) ? null : paraInstante(milissegundos);
}

export function conferirDecisaoDaTransferencia(pedido: {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pacote: PacoteDoCampo;
  readonly pendente: TransferenciaPendente;
  readonly agora: Instante;
}): Resultado<null, ErroDaAprovacao> {
  if (pedido.pendente.autorId === pedido.usuario.id) {
    return falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' });
  }
  const retiroId = retiroDoPasto(pedido.pacote, pedido.pendente.pastosDeDestino[0] ?? null);
  if (retiroId === undefined) return falha({ codigo: 'transferencia_sem_retiro_de_destino' });
  const contexto: ContextoDaTransferencia = {
    usuario: pedido.usuario,
    fazendaId: pedido.fazendaId,
    pacote: pedido.pacote,
    gravadoEm: instanteDoSincronizado(pedido.pendente.sincronizadoEm),
    agora: pedido.agora,
  };
  return destinoTemCapataz(pedido.pacote, retiroId) ? recebeComCapataz(contexto, retiroId) : recebeSemCapataz(contexto);
}

export function transferenciasQueRecebe(pedido: {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pacote: PacoteDoCampo;
  readonly pendentes: ReadonlyArray<TransferenciaPendente>;
  readonly agora: Instante;
}): ReadonlyArray<TransferenciaPendente> {
  const { pendentes, ...contexto } = pedido;
  return pendentes.filter((pendente) => conferirDecisaoDaTransferencia({ ...contexto, pendente }).ok);
}

export function conferirDecisaoDoLancamento(contexto: Contexto): Resultado<null, ErroDaAprovacao> {
  if (contexto.autorId === contexto.usuario.id) {
    return falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' });
  }
  return conferirPorTipo(contexto);
}

export function conferirRevisaoDoLancamento(contexto: {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly autorId: string;
}): Resultado<null, ErroDaAprovacao> {
  if (contexto.autorId === contexto.usuario.id) {
    return falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' });
  }
  const pode = vinculosNaFazenda(contexto.usuario, contexto.fazendaId).some((vinculo) => {
    if (vinculo.papel === 'usuario_fazenda') return vinculo.perfil === 'admin';
    return vinculo.papel === 'consultor_responsavel' || vinculo.papel === 'consultor_secundario';
  });
  return pode ? sucesso(null) : falha({ codigo: 'revisao_so_por_admin_ou_consultor' });
}
