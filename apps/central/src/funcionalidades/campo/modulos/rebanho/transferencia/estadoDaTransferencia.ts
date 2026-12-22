import type { DestinoDaTransferencia, LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote, pastosBloqueadosPorTransferencia, repartirLinhas, retiroDoPasto } from '@central/dominio';
import { lerInteiro } from '../apoioDoRebanho.ts';
import { faltaEncurtar } from '../../../componentes/limiteDoTexto.ts';

export type PassoDaTransferencia = 'origem' | 'destino' | 'revisao' | 'resultado';

export type ModoDeDestino = 'todos' | 'dividir' | 'outro_retiro';

export type EscolhaNoPastoOcupado = 'juntar' | 'separar';

export type DestinoEmEdicao = {
  readonly chave: number;
  readonly pastoId: string;
  readonly quantidade: string;
  readonly escolha: EscolhaNoPastoOcupado;
  readonly juntarComLoteId: string;
  readonly novoNome: string;
};

export type EstadoDaTransferencia = {
  readonly passo: PassoDaTransferencia;
  readonly loteId: string;
  readonly modo: ModoDeDestino;
  readonly destinos: ReadonlyArray<DestinoEmEdicao>;
  readonly proxima: number;
};

export function destinoVazio(chave: number): DestinoEmEdicao {
  return { chave, pastoId: '', quantidade: '', escolha: 'juntar', juntarComLoteId: '', novoNome: '' };
}

export const ESTADO_INICIAL: EstadoDaTransferencia = {
  passo: 'origem',
  loteId: '',
  modo: 'todos',
  destinos: [destinoVazio(0)],
  proxima: 1,
};

export function modoDoValor(valor: string): ModoDeDestino {
  return valor === 'dividir' || valor === 'outro_retiro' ? valor : 'todos';
}

export function lotesNoPasto(foto: PacoteDoCampo, pastoId: string, origemId: string): ReadonlyArray<LoteDoCampo> {
  return foto.lotes.filter((lote) => lote.ativo && lote.pastoId === pastoId && lote.id !== origemId);
}

export function pastosPossiveis(foto: PacoteDoCampo, origem: LoteDoCampo, modo: ModoDeDestino) {
  const retiroDaOrigem = retiroDoPasto(foto, origem.pastoId);
  const bloqueados = pastosBloqueadosPorTransferencia(foto);
  return foto.pastos.filter(({ id, retiroId }) => {
    if (id === origem.pastoId || bloqueados.has(id)) return false;
    return modo === 'outro_retiro' ? retiroId !== retiroDaOrigem : retiroId === retiroDaOrigem;
  });
}

export function pastosBloqueados(foto: PacoteDoCampo): ReadonlyArray<string> {
  return [...pastosBloqueadosPorTransferencia(foto)];
}

export function quantidadeDoDestino(modo: ModoDeDestino, destino: DestinoEmEdicao, total: number): number | null {
  return modo === 'dividir' ? lerInteiro(destino.quantidade) : total;
}

export function somaDosDestinos(estado: EstadoDaTransferencia, total: number): number {
  return estado.destinos.reduce((soma, destino) => soma + (quantidadeDoDestino(estado.modo, destino, total) ?? 0), 0);
}

export function destinosDoPayload(
  foto: PacoteDoCampo,
  lote: LoteDoCampo,
  estado: EstadoDaTransferencia,
): ReadonlyArray<DestinoDaTransferencia> {
  const total = cabecasDoLote(lote);
  const quantidades = estado.destinos.map((destino) => quantidadeDoDestino(estado.modo, destino, total) ?? 0);
  const linhas = repartirLinhas(lote, quantidades);
  return estado.destinos.map((destino, posicao) => {
    const ocupados = lotesNoPasto(foto, destino.pastoId, lote.id);
    const juntar = ocupados.length > 0 && destino.escolha === 'juntar';
    const alvo = ocupados.find(({ id }) => id === destino.juntarComLoteId) ?? ocupados[0];
    return {
      pastoId: destino.pastoId,
      juntarComLoteId: juntar && alvo !== undefined ? alvo.id : null,
      novoNome: juntar ? null : destino.novoNome.trim() === '' ? lote.nome : destino.novoNome.trim(),
      linhas: linhas[posicao] ?? [],
    };
  });
}

export function pendenciaDaTransferencia(
  foto: PacoteDoCampo,
  lote: LoteDoCampo,
  estado: EstadoDaTransferencia,
): string | undefined {
  const total = cabecasDoLote(lote);
  const faltaPasto = estado.destinos.some(({ pastoId }) => pastoId === '');
  if (faltaPasto) return 'Escolha o pasto de destino';
  const pastos = estado.destinos.map(({ pastoId }) => pastoId);
  if (new Set(pastos).size !== pastos.length) return 'Pasto repetido nos destinos';
  const quantidades = estado.destinos.map((destino) => quantidadeDoDestino(estado.modo, destino, total));
  if (quantidades.some((valor) => valor === null || valor <= 0)) return 'Informe a quantidade de cada pasto';
  const soma = somaDosDestinos(estado, total);
  if (soma > total) return 'A soma passa do lote';
  if (!foto.pastos.some(({ id }) => id === lote.pastoId)) return 'O lote está sem pasto';
  return faltaEncurtar(...destinosDoPayload(foto, lote, estado).map(({ novoNome }) => novoNome ?? ''));
}

export function oQueFaltaNoPasso(
  foto: PacoteDoCampo,
  origem: LoteDoCampo | undefined,
  estado: EstadoDaTransferencia,
): string | undefined {
  if (origem === undefined) return 'Escolha o lote';
  return estado.passo === 'destino' ? pendenciaDaTransferencia(foto, origem, estado) : undefined;
}

export function proximoPasso(passo: PassoDaTransferencia): PassoDaTransferencia {
  if (passo === 'origem') return 'destino';
  return passo === 'destino' ? 'revisao' : 'resultado';
}

export function passoAnterior(passo: PassoDaTransferencia): PassoDaTransferencia {
  return passo === 'revisao' ? 'destino' : 'origem';
}
