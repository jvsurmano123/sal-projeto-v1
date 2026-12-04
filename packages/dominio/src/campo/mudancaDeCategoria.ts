import { sucesso } from '../compartilhado/resultado.ts';
import {
  encerrarSeVazio,
  idDerivado,
  juntarLinhas,
  recusar,
  trocarLote,
  type AplicacaoNoPacote,
  type ContextoDoFato,
} from './apoio.ts';
import type { LinhaDoLote, LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

function loteNovoDaDesmama({
  pacote,
  lote,
  novoNome,
  novas,
  contexto,
}: {
  readonly pacote: PacoteDoCampo;
  readonly lote: LoteDoCampo;
  readonly novoNome: string;
  readonly novas: ReadonlyArray<LinhaDoLote>;
  readonly contexto: ContextoDoFato;
}): AplicacaoNoPacote {
  if (lote.pastoId === null) return recusar('destino_invalido', 'loteDestinoId');
  const novo: LoteDoCampo = {
    id: idDerivado(contexto.id, 1),
    codigo: null,
    nome: novoNome,
    pastoId: lote.pastoId,
    ativo: true,
    composicao: juntarLinhas([], novas),
  };
  return sucesso({ ...pacote, lotes: [...pacote.lotes, novo] });
}

export function destinoDaMudanca({
  pacote,
  lote,
  destino,
  tirado,
  novas,
  novoNome,
  criarNovo,
  contexto,
}: {
  readonly pacote: PacoteDoCampo;
  readonly lote: LoteDoCampo;
  readonly destino: LoteDoCampo;
  readonly tirado: LoteDoCampo;
  readonly novas: ReadonlyArray<LinhaDoLote>;
  readonly novoNome: string;
  readonly criarNovo: 'sim' | 'nao';
  readonly contexto: ContextoDoFato;
}): AplicacaoNoPacote {
  if (criarNovo === 'sim') {
    return loteNovoDaDesmama({ pacote: trocarLote(pacote, encerrarSeVazio(tirado)), lote, novoNome, novas, contexto });
  }
  const alvo = destino.id === lote.id ? tirado : destino;
  const comDestino = trocarLote(pacote, { ...alvo, composicao: juntarLinhas(alvo.composicao, novas) });
  return sucesso(destino.id === lote.id ? comDestino : trocarLote(comDestino, encerrarSeVazio(tirado)));
}
