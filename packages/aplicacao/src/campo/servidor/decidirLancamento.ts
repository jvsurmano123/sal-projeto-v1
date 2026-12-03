import {
  agregadosDoLancamento,
  aplicarLancamento,
  autorizar,
  efeitosDoLancamento,
  falha,
  hojeDoLancamento,
  sucesso,
  type ErroDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type SituacaoDoEvento,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { LancamentoParaDecidir, DecisaoDoLancamento } from './portas.ts';
import type { DependenciasDosLancamentos } from './registrarLancamento.ts';
import { tentarDeNovo } from './tentativas.ts';

export type ComandoDeDecidirLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisao: 'aprovado' | 'rejeitado';
  readonly motivo: string | null;
};

export type ErroDeDecidirLancamento =
  | RecusaNaFazenda
  | FalhaDeConexao
  | ErroDoCampo
  | { readonly codigo: 'lancamento_nao_encontrado' }
  | { readonly codigo: 'lancamento_ja_decidido' }
  | { readonly codigo: 'motivo_da_rejeicao_obrigatorio' }
  | { readonly codigo: 'nao_pode_decidir_o_proprio_lancamento' };

function podeResolverRevisao(usuario: UsuarioParaAutorizar, fazendaId: string): boolean {
  return usuario.vinculos.some((vinculo) => {
    if (vinculo.fazendaId !== fazendaId) return false;
    if (vinculo.papel === 'usuario_fazenda') return vinculo.perfil === 'admin';
    return vinculo.papel === 'consultor_responsavel' || vinculo.papel === 'consultor_secundario';
  });
}

function autorizarDecisao(
  { usuario, fazendaId, decisao, motivo }: ComandoDeDecidirLancamento,
  { situacao, autorId }: LancamentoParaDecidir,
): Resultado<null, ErroDeDecidirLancamento> {
  if (situacao === 'em_revisao') {
    return podeResolverRevisao(usuario, fazendaId)
      ? sucesso(null)
      : falha({ codigo: 'acao_fora_do_perfil', acao: 'aprovar', fazendaId });
  }
  if (situacao !== 'aguardando_aprovacao') return falha({ codigo: 'lancamento_ja_decidido' });
  const autorizado = autorizar(usuario, { tipo: 'aprovar' }, { id: fazendaId });
  if (!autorizado.ok) return falha(autorizado.erro);
  if (decisao === 'rejeitado' && motivo === null) return falha({ codigo: 'motivo_da_rejeicao_obrigatorio' });
  return autorId === usuario.id ? falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' }) : sucesso(null);
}

type Consequencia = Pick<DecisaoDoLancamento, 'agregados' | 'efeitos' | 'sequencia'>;

function consequenciaDaDecisao(
  pacote: PacoteDoCampo,
  { decisao }: ComandoDeDecidirLancamento,
  { lancamento, hoje }: { readonly lancamento: LancamentoDoCampo; readonly hoje: string },
): Resultado<Consequencia, ErroDoCampo> {
  const agregados = agregadosDoLancamento(pacote, lancamento);
  if (decisao === 'rejeitado') return sucesso({ agregados, efeitos: null, sequencia: pacote.sequencia });
  const aplicado = aplicarLancamento(pacote, lancamento, hoje);
  if (!aplicado.ok) return aplicado;
  const efeitos = efeitosDoLancamento(pacote, aplicado.valor, lancamento);
  return sucesso({ agregados, efeitos, sequencia: pacote.sequencia });
}

async function tentar(
  { lancamentos, relogio }: DependenciasDosLancamentos,
  comando: ComandoDeDecidirLancamento,
): Promise<Resultado<SituacaoDoEvento | 'refazer', ErroDeDecidirLancamento>> {
  const { fazendaId, eventoId, decisao, motivo, usuario } = comando;
  const lido = await lancamentos.lerParaDecidir(fazendaId, eventoId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'lancamento_nao_encontrado' });
  const autorizado = autorizarDecisao(comando, lido.valor);
  if (!autorizado.ok) return autorizado;
  const pacote = await lancamentos.lerPacote(fazendaId);
  if (!pacote.ok) return pacote;
  if (pacote.valor === null) return falha({ codigo: 'lancamento_nao_encontrado' });
  const { lancamento } = lido.valor;
  const agora = relogio.agora();
  const hoje = hojeDoLancamento(lancamento.registradoEm, agora, pacote.valor.fuso);
  const consequencia = consequenciaDaDecisao(pacote.valor, comando, { lancamento, hoje });
  if (!consequencia.ok) return consequencia;
  return lancamentos.decidir({
    fazendaId,
    eventoId,
    decisorId: usuario.id,
    decisao,
    motivo,
    decididoEm: new Date(agora).toISOString(),
    ...consequencia.valor,
  });
}

export function criarDecidirLancamento(dependencias: DependenciasDosLancamentos) {
  return async (comando: ComandoDeDecidirLancamento): Promise<Resultado<SituacaoDoEvento, ErroDeDecidirLancamento>> => {
    const ve = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, { id: comando.fazendaId });
    if (!ve.ok) return falha(ve.erro);
    return tentarDeNovo(() => tentar(dependencias, comando));
  };
}
