import { sucesso } from '../compartilhado/resultado.ts';
import {
  acharLote,
  cabecasDoLote,
  encerrarSeVazio,
  idDerivado,
  juntarLinhas,
  recusar,
  tirarLinhas,
  trocarLote,
  type AplicacaoNoPacote,
  type ContextoDoFato,
} from './apoio.ts';
import type { DestinoDaTransferencia, PayloadsDoCampo } from './lancamento.ts';
import type { LinhaDoLote, LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

export const PASSO_DOS_IDS = 100;

function ehLoteInteiro(lote: LoteDoCampo, destino: DestinoDaTransferencia): boolean {
  const total = destino.linhas.reduce((soma, { cabecas }) => soma + cabecas, 0);
  return total === cabecasDoLote(lote);
}

function linhasDoDestino(lote: LoteDoCampo, destino: DestinoDaTransferencia, base: string): ReadonlyArray<LinhaDoLote> {
  return destino.linhas.flatMap(({ composicaoId, cabecas }, posicao) => {
    const linha = lote.composicao.find(({ id }) => id === composicaoId);
    return linha === undefined ? [] : [{ ...linha, id: idDerivado(base, posicao + 1), cabecas }];
  });
}

function colocarNoDestino(
  pacote: PacoteDoCampo,
  destino: DestinoDaTransferencia,
  nova: { readonly base: string; readonly linhas: ReadonlyArray<LinhaDoLote> },
): AplicacaoNoPacote {
  if (destino.juntarComLoteId !== null) {
    const alvo = acharLote(pacote, destino.juntarComLoteId);
    if (alvo === undefined || alvo.pastoId !== destino.pastoId) return recusar('destino_invalido', 'juntarComLoteId');
    return sucesso(trocarLote(pacote, { ...alvo, composicao: juntarLinhas(alvo.composicao, nova.linhas) }));
  }
  const nome = (destino.novoNome ?? '').trim();
  if (nome === '') return recusar('nome_obrigatorio', 'novoNome');
  const lote: LoteDoCampo = {
    id: nova.base,
    codigo: null,
    nome,
    pastoId: destino.pastoId,
    ativo: true,
    composicao: juntarLinhas([], nova.linhas),
  };
  return sucesso({ ...pacote, lotes: [...pacote.lotes, lote] });
}

function erroDoDestino(pacote: PacoteDoCampo, lote: LoteDoCampo, destino: DestinoDaTransferencia) {
  if (!pacote.pastos.some(({ id }) => id === destino.pastoId)) return recusar('pasto_nao_encontrado', 'pastoId');
  if (destino.pastoId === lote.pastoId) return recusar('destino_invalido', 'pastoId');
  return destino.juntarComLoteId === lote.id ? recusar('destino_invalido', 'juntarComLoteId') : undefined;
}

export function aplicarTransferencia(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['transferencia'],
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  const lote = acharLote(pacote, payload.loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  const [primeiro, ...outros] = payload.destinos;
  if (primeiro === undefined) return recusar('sem_itens', 'destinos');
  const erro = payload.destinos
    .map((destino) => erroDoDestino(pacote, lote, destino))
    .find((achado) => achado !== undefined);
  if (erro !== undefined) return erro;
  if (outros.length === 0 && primeiro.juntarComLoteId === null && ehLoteInteiro(lote, primeiro)) {
    const conferido = tirarLinhas(lote, primeiro.linhas);
    return conferido.ok ? sucesso(trocarLote(pacote, { ...lote, pastoId: primeiro.pastoId })) : conferido;
  }
  return dividir(pacote, { lote, destinos: payload.destinos }, contexto);
}

function dividir(
  pacote: PacoteDoCampo,
  divisao: { readonly lote: LoteDoCampo; readonly destinos: ReadonlyArray<DestinoDaTransferencia> },
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  const tirado = tirarLinhas(
    divisao.lote,
    divisao.destinos.flatMap(({ linhas }) => linhas),
  );
  if (!tirado.ok) return tirado;
  let atual = trocarLote(pacote, encerrarSeVazio(tirado.valor));
  for (const [posicao, destino] of divisao.destinos.entries()) {
    const base = idDerivado(contexto.id, (posicao + 1) * PASSO_DOS_IDS);
    const linhas = linhasDoDestino(divisao.lote, destino, base);
    const colocado = colocarNoDestino(atual, destino, { base, linhas });
    if (!colocado.ok) return colocado;
    atual = colocado.valor;
  }
  return sucesso(atual);
}
