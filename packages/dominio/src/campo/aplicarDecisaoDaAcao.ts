import { sucesso } from '../compartilhado/resultado.ts';
import { recusar, type AplicacaoNoPacote, type ContextoDoFato } from './apoio.ts';
import type { PayloadsDoCampo } from './lancamento.ts';
import type { AcaoDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

function trocarAcao(pacote: PacoteDoCampo, nova: AcaoDoCampo): AplicacaoNoPacote {
  return sucesso({ ...pacote, acoes: pacote.acoes.map((acao) => (acao.id === nova.id ? nova : acao)) });
}

function jaValidada({ validadaEm }: AcaoDoCampo): boolean {
  return validadaEm !== null && validadaEm !== undefined;
}

export function aplicarAcaoValidada(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['acao_validada'],
  { dia }: ContextoDoFato,
): AplicacaoNoPacote {
  const acao = pacote.acoes.find(({ id }) => id === payload.acaoId);
  if (acao === undefined) return recusar('acao_nao_encontrada', 'acaoId');
  if (jaValidada(acao)) return sucesso(pacote);
  if (acao.situacao !== 'feita') return recusar('acao_nao_feita', 'acaoId');
  return trocarAcao(pacote, { ...acao, validadaEm: dia });
}

export function aplicarAcaoReaberta(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['acao_reaberta'],
): AplicacaoNoPacote {
  const acao = pacote.acoes.find(({ id }) => id === payload.acaoId);
  if (acao === undefined) return recusar('acao_nao_encontrada', 'acaoId');
  const motivo = payload.motivo.trim();
  if (motivo === '') return recusar('motivo_obrigatorio', 'motivo');
  if (jaValidada(acao)) return recusar('acao_ja_validada', 'acaoId');
  if (acao.situacao !== 'feita') return recusar('acao_nao_feita', 'acaoId');
  return trocarAcao(pacote, { ...acao, situacao: 'aberta', feitaEm: null, motivo });
}
