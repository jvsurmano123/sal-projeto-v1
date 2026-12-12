import {
  agregadosDoLancamento,
  conferirQuemDecideASugestao,
  efeitosDaCorrecaoDaDistribuicao,
  falha,
  sucesso,
  type CorrecaoDaDistribuicao,
  type EfeitosDoLancamento,
  type ErroDeQuemDecideASugestao,
  type ErroDoCampo,
  type PacoteDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { GeradorDeId, Relogio } from '../compartilhado/portas.ts';
import type { RepositorioDosLancamentos } from '../campo/servidor/portas.ts';
import { tentarDeNovo } from '../campo/servidor/tentativas.ts';
import type {
  FalhaDaGravacaoDaSugestao,
  RepositorioDasSugestoes,
  SugestaoGravada,
  SugestaoParaDecidir,
} from './portas.ts';

export type DependenciasDasSugestoes = {
  readonly sugestoes: RepositorioDasSugestoes;
  readonly lancamentos: Pick<RepositorioDosLancamentos, 'lerPacote'>;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type ComandoDeDecidirSugestaoPelaFazenda = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly sugestaoId: string;
  readonly decisao: 'aceita' | 'recusada';
  readonly motivo: string | null;
};

export type ErroDeDecidirSugestao =
  | ErroDeQuemDecideASugestao
  | ErroDoCampo
  | FalhaDeConexao
  | FalhaDaGravacaoDaSugestao
  | { readonly codigo: 'motivo_da_recusa_obrigatorio' }
  | { readonly codigo: 'sugestao_nao_encontrada' }
  | { readonly codigo: 'sugestao_ja_decidida' }
  | { readonly codigo: 'sugestao_fora_da_distribuicao' }
  | { readonly codigo: 'sugestao_sem_valor' };

type Consequencia = {
  readonly efeitos: EfeitosDoLancamento | null;
  readonly agregados: ReadonlyArray<string>;
  readonly sequencia: number;
};

function correcaoDaSugestao(sugestao: SugestaoParaDecidir): Resultado<CorrecaoDaDistribuicao, ErroDeDecidirSugestao> {
  const lancamento = sugestao.lancamento;
  if (lancamento?.tipo !== 'distribuicao' || sugestao.situacaoDoLancamento !== 'aceito') {
    return falha({ codigo: 'sugestao_fora_da_distribuicao' });
  }
  const vigentes = sugestao.sacosVigentes ?? lancamento.payload.sacos;
  if (sugestao.regra === 'distribuicao_repetida') {
    return sucesso({ tipo: 'anular', original: lancamento.payload, vigentes });
  }
  if (sugestao.sacosSugeridos === null) return falha({ codigo: 'sugestao_sem_valor' });
  return sucesso({ tipo: 'corrigir', original: lancamento.payload, vigentes, sacos: sugestao.sacosSugeridos });
}

function consequenciaDoAceite(
  pacote: PacoteDoCampo,
  sugestao: SugestaoParaDecidir,
): Resultado<Consequencia, ErroDeDecidirSugestao> {
  const correcao = correcaoDaSugestao(sugestao);
  if (!correcao.ok) return correcao;
  const efeitos = efeitosDaCorrecaoDaDistribuicao(pacote, correcao.valor);
  if (!efeitos.ok) return efeitos;
  const agregados = sugestao.lancamento === null ? [] : agregadosDoLancamento(pacote, sugestao.lancamento);
  return sucesso({ efeitos: efeitos.valor, agregados, sequencia: pacote.sequencia });
}

async function consequenciaDaDecisao(
  dependencias: DependenciasDasSugestoes,
  comando: ComandoDeDecidirSugestaoPelaFazenda,
  sugestao: SugestaoParaDecidir,
): Promise<Resultado<Consequencia, ErroDeDecidirSugestao>> {
  if (comando.decisao === 'recusada') return sucesso({ efeitos: null, agregados: [], sequencia: 0 });
  const pacote = await dependencias.lancamentos.lerPacote(comando.fazendaId);
  if (!pacote.ok) return pacote;
  if (pacote.valor === null) return falha({ codigo: 'sugestao_nao_encontrada' });
  return consequenciaDoAceite(pacote.valor, sugestao);
}

async function tentar(
  dependencias: DependenciasDasSugestoes,
  comando: ComandoDeDecidirSugestaoPelaFazenda,
): Promise<Resultado<SugestaoGravada | 'refazer', ErroDeDecidirSugestao>> {
  const lida = await dependencias.sugestoes.lerParaDecidir(comando.fazendaId, comando.sugestaoId);
  if (!lida.ok) return lida;
  if (lida.valor === null) return falha({ codigo: 'sugestao_nao_encontrada' });
  if (lida.valor.situacao !== 'sugerida') return falha({ codigo: 'sugestao_ja_decidida' });
  const consequencia = await consequenciaDaDecisao(dependencias, comando, lida.valor);
  if (!consequencia.ok) return consequencia;
  return dependencias.sugestoes.decidir({
    fazendaId: comando.fazendaId,
    sugestaoId: comando.sugestaoId,
    decisao: comando.decisao,
    motivo: comando.motivo,
    autorId: comando.usuario.id,
    correcaoId: dependencias.ids.gerar(),
    decididoEm: new Date(dependencias.relogio.agora()).toISOString(),
    ...consequencia.valor,
  });
}

export function criarDecidirSugestaoPelaFazenda(dependencias: DependenciasDasSugestoes) {
  return async (
    comando: ComandoDeDecidirSugestaoPelaFazenda,
  ): Promise<Resultado<SugestaoGravada, ErroDeDecidirSugestao | { readonly codigo: 'falha_no_servidor' }>> => {
    const pode = conferirQuemDecideASugestao(comando.usuario, comando.fazendaId);
    if (!pode.ok) return pode;
    const motivo = comando.motivo?.trim() ?? '';
    if (comando.decisao === 'recusada' && motivo === '') return falha({ codigo: 'motivo_da_recusa_obrigatorio' });
    return tentarDeNovo(() => tentar(dependencias, { ...comando, motivo: motivo === '' ? null : motivo }));
  };
}
