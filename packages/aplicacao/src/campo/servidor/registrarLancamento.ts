import {
  agregadosDoLancamento,
  aplicarLancamento,
  autorizar,
  autorizarLancamento,
  efeitosDoLancamento,
  falha,
  hojeDoLancamento,
  type ErroDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type {
  DecisaoDoServidor,
  FalhaDaGravacaoDoLancamento,
  GravacaoDoLancamento,
  LancamentoGravado,
  RepositorioDosLancamentos,
} from './portas.ts';
import { tentarDeNovo } from './tentativas.ts';

export type DependenciasDosLancamentos = {
  readonly lancamentos: RepositorioDosLancamentos;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type ComandoDeRegistrarLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly lancamento: LancamentoDoCampo;
};

export type ErroDeRegistrarLancamento =
  RecusaNaFazenda | FalhaDaGravacaoDoLancamento | { readonly codigo: 'fazenda_nao_encontrada' };

type Avaliacao = Pick<GravacaoDoLancamento, 'decisao' | 'motivoDaRevisao' | 'agregados' | 'efeitos'>;

const ERROS_DE_PERMISSAO: ReadonlyArray<RecusaNaFazenda['codigo']> = [
  'sem_vinculo_com_a_fazenda',
  'acao_fora_do_perfil',
  'retiro_fora_do_escopo',
  'ajuste_local_sem_justificativa',
  'evento_de_outra_pessoa',
  'mes_fechado',
  'acao_desligada_para_o_usuario',
  'nao_e_o_responsavel',
];

function ehRecusa(erro: ErroDoCampo | RecusaNaFazenda): erro is RecusaNaFazenda {
  return ERROS_DE_PERMISSAO.some((codigo) => codigo === erro.codigo);
}

function emRevisao(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo, erro: ErroDoCampo): Avaliacao {
  const motivoDaRevisao = { codigo: erro.codigo, ...(erro.campo === undefined ? {} : { campo: erro.campo }) };
  return {
    decisao: 'em_revisao',
    motivoDaRevisao,
    agregados: agregadosDoLancamento(pacote, lancamento),
    efeitos: null,
  };
}

function avaliar(
  pacote: PacoteDoCampo,
  { usuario, lancamento }: ComandoDeRegistrarLancamento,
  hoje: string,
): Resultado<Avaliacao, RecusaNaFazenda> {
  const autorizado = autorizarLancamento(pacote, lancamento, usuario);
  if (!autorizado.ok) {
    return ehRecusa(autorizado.erro)
      ? falha(autorizado.erro)
      : { ok: true, valor: emRevisao(pacote, lancamento, autorizado.erro) };
  }
  const aplicado = aplicarLancamento(pacote, lancamento, hoje);
  if (!aplicado.ok) return { ok: true, valor: emRevisao(pacote, lancamento, aplicado.erro) };
  const decisao: DecisaoDoServidor = autorizado.valor === 'pode' ? 'aceito' : 'aguardando_aprovacao';
  return {
    ok: true,
    valor: {
      decisao,
      motivoDaRevisao: null,
      agregados: agregadosDoLancamento(pacote, lancamento),
      efeitos: decisao === 'aceito' ? efeitosDoLancamento(pacote, aplicado.valor, lancamento) : null,
    },
  };
}

async function tentar(
  { lancamentos, relogio }: DependenciasDosLancamentos,
  comando: ComandoDeRegistrarLancamento,
): Promise<Resultado<LancamentoGravado | 'refazer', ErroDeRegistrarLancamento>> {
  const { usuario, aparelhoId, lancamento } = comando;
  const lido = await lancamentos.lerPacote(lancamento.fazendaId);
  if (!lido.ok) return lido;
  const pacote = lido.valor;
  if (pacote === null) return falha({ codigo: 'fazenda_nao_encontrada' });
  const hoje = hojeDoLancamento(lancamento.registradoEm, relogio.agora(), pacote.fuso);
  const avaliado = avaliar(pacote, comando, hoje);
  const jaGravado = pacote.eventos.some(({ id, autorId }) => id === lancamento.id && autorId === usuario.id);
  if (!avaliado.ok && !jaGravado) return avaliado;
  const avaliacao = avaliado.ok ? avaliado.valor : emRevisao(pacote, lancamento, { codigo: 'texto_obrigatorio' });
  return lancamentos.gravar({
    lancamento,
    autorId: usuario.id,
    aparelhoId,
    sequencia: pacote.sequencia,
    ...avaliacao,
  });
}

export function criarRegistrarLancamento(dependencias: DependenciasDosLancamentos) {
  return async (
    comando: ComandoDeRegistrarLancamento,
  ): Promise<Resultado<LancamentoGravado, ErroDeRegistrarLancamento>> => {
    const { fazendaId } = comando.lancamento;
    const ve = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, { id: fazendaId });
    if (!ve.ok) return falha(ve.erro);
    return tentarDeNovo(() => tentar(dependencias, comando));
  };
}
