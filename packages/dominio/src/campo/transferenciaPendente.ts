import { acharLote, ehCabecas, recusar, retiroDoPasto } from './apoio.ts';
import type { DestinoDaTransferencia, ErroDoCampo, LinhaQueSai, PayloadsDoCampo } from './lancamento.ts';
import type { LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';
import { sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type AlocacaoDaTransferencia = { readonly pastoId: string; readonly cabecas: number };

export type TransferenciaPendente = {
  readonly eventoId: string;
  readonly autorId: string;
  readonly registradoEm: string;
  readonly sincronizadoEm?: string;
  readonly loteId: string;
  readonly pastoDeOrigemId: string | null;
  readonly pastosDeDestino: ReadonlyArray<string>;
  readonly cabecasPorPasto: ReadonlyArray<{ readonly pastoId: string; readonly cabecas: number }>;
  readonly cabecas: number;
};

function comSincronizadoEm(evento: PacoteDoCampo['eventos'][number]): Pick<TransferenciaPendente, 'sincronizadoEm'> {
  return evento.sincronizadoEm === undefined ? {} : { sincronizadoEm: evento.sincronizadoEm };
}

function linhasDoPayload(payload: PayloadsDoCampo['transferencia']): ReadonlyArray<LinhaQueSai> {
  return payload.destinos.flatMap(({ linhas }) => linhas);
}

export function cabecasDaTransferencia(payload: PayloadsDoCampo['transferencia']): number {
  return linhasDoPayload(payload).reduce((soma, { cabecas }) => soma + cabecas, 0);
}

function ehLinhaQueSai(valor: unknown): valor is LinhaQueSai {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'composicaoId' in valor &&
    typeof valor.composicaoId === 'string' &&
    'cabecas' in valor &&
    typeof valor.cabecas === 'number'
  );
}

function ehDestino(valor: unknown): valor is DestinoDaTransferencia {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'pastoId' in valor &&
    typeof valor.pastoId === 'string' &&
    'linhas' in valor &&
    Array.isArray(valor.linhas) &&
    valor.linhas.every(ehLinhaQueSai)
  );
}

function destinosDoPayload(payload: Readonly<Record<string, unknown>>): ReadonlyArray<DestinoDaTransferencia> {
  const destinos = payload['destinos'];
  return Array.isArray(destinos) ? destinos.filter(ehDestino) : [];
}

export function transferenciasPendentes(pacote: PacoteDoCampo): ReadonlyArray<TransferenciaPendente> {
  return pacote.eventos.flatMap((evento) => {
    if (evento.tipo !== 'transferencia' || evento.situacao !== 'aguardando_aprovacao') return [];
    const loteId = typeof evento.payload['loteId'] === 'string' ? evento.payload['loteId'] : null;
    if (loteId === null) return [];
    const destinos = destinosDoPayload(evento.payload);
    if (destinos.length === 0) return [];
    const lote = pacote.lotes.find(({ id }) => id === loteId);
    const cabecas = destinos.reduce(
      (soma, destino) => soma + destino.linhas.reduce((parcial, linha) => parcial + linha.cabecas, 0),
      0,
    );
    return [
      {
        eventoId: evento.id,
        autorId: evento.autorId,
        registradoEm: evento.registradoEm,
        ...comSincronizadoEm(evento),
        loteId,
        pastoDeOrigemId: lote?.pastoId ?? null,
        pastosDeDestino: destinos.map(({ pastoId }) => pastoId),
        cabecasPorPasto: destinos.map(({ pastoId, linhas }) => ({
          pastoId,
          cabecas: linhas.reduce((soma, linha) => soma + linha.cabecas, 0),
        })),
        cabecas,
      },
    ];
  });
}

export function lotesACaminho(pacote: PacoteDoCampo): ReadonlySet<string> {
  return new Set(transferenciasPendentes(pacote).map(({ loteId }) => loteId));
}

export function pastosBloqueadosPorTransferencia(pacote: PacoteDoCampo): ReadonlySet<string> {
  return new Set(
    transferenciasPendentes(pacote).flatMap(({ pastoDeOrigemId }) =>
      pastoDeOrigemId === null ? [] : [pastoDeOrigemId],
    ),
  );
}

export function repartirLinhas(
  lote: LoteDoCampo,
  quantidades: ReadonlyArray<number>,
): ReadonlyArray<ReadonlyArray<LinhaQueSai>> {
  const restante = new Map(lote.composicao.map((linha) => [linha.id, linha.cabecas]));
  return quantidades.map((quantidade) => {
    let falta = quantidade;
    const tiradas: LinhaQueSai[] = [];
    for (const linha of lote.composicao) {
      const disponivel = restante.get(linha.id) ?? 0;
      const tirar = Math.min(disponivel, falta);
      if (tirar <= 0) continue;
      restante.set(linha.id, disponivel - tirar);
      falta -= tirar;
      tiradas.push({ composicaoId: linha.id, cabecas: tirar });
    }
    return tiradas;
  });
}

function destinoOriginal(
  payload: PayloadsDoCampo['transferencia'],
  pastoId: string,
): DestinoDaTransferencia | undefined {
  return payload.destinos.find((destino) => destino.pastoId === pastoId);
}

function nomeDoDestino({
  payload,
  lote,
  pastoId,
  posicao,
}: {
  readonly payload: PayloadsDoCampo['transferencia'];
  readonly lote: LoteDoCampo;
  readonly pastoId: string;
  readonly posicao: number;
}): string | null {
  const original = destinoOriginal(payload, pastoId);
  const nome = (original?.novoNome ?? payload.destinos[0]?.novoNome ?? lote.nome).trim();
  return posicao === 0 ? nome : `${nome} ${String(posicao + 1)}`;
}

function erroDeUmDestino(
  pacote: PacoteDoCampo,
  {
    lote,
    pastoId,
    cabecas,
    retiroDoDestino,
  }: {
    readonly lote: LoteDoCampo;
    readonly pastoId: string;
    readonly cabecas: number;
    readonly retiroDoDestino: string | undefined;
  },
): ErroDoCampo | undefined {
  if (!pacote.pastos.some(({ id }) => id === pastoId)) return recusar('pasto_nao_encontrado', 'pastoId').erro;
  if (retiroDoPasto(pacote, pastoId) !== retiroDoDestino) return recusar('destino_invalido', 'pastoId').erro;
  if (pastoId === lote.pastoId) return recusar('destino_invalido', 'pastoId').erro;
  return ehCabecas(cabecas) ? undefined : recusar('cabecas_invalidas', 'cabecas').erro;
}

function erroDaAlocacao(
  pacote: PacoteDoCampo,
  {
    lote,
    total,
    alocacao,
    retiroDoDestino,
  }: {
    readonly lote: LoteDoCampo;
    readonly total: number;
    readonly alocacao: ReadonlyArray<AlocacaoDaTransferencia>;
    readonly retiroDoDestino: string | undefined;
  },
): ErroDoCampo | undefined {
  if (alocacao.length === 0) return recusar('sem_itens', 'alocacao').erro;
  const pastos = alocacao.map(({ pastoId }) => pastoId);
  if (new Set(pastos).size !== pastos.length) return recusar('destino_invalido', 'pastoId').erro;
  const erro = alocacao
    .map(({ pastoId, cabecas }) => erroDeUmDestino(pacote, { lote, pastoId, cabecas, retiroDoDestino }))
    .find((achado) => achado !== undefined);
  if (erro !== undefined) return erro;
  const soma = alocacao.reduce((totalAtual, { cabecas }) => totalAtual + cabecas, 0);
  return soma === total ? undefined : recusar('soma_nao_fecha', 'alocacao', total).erro;
}

export function alocarTransferencia(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['transferencia'],
  alocacao: ReadonlyArray<AlocacaoDaTransferencia>,
): Resultado<PayloadsDoCampo['transferencia'], ErroDoCampo> {
  const lote = acharLote(pacote, payload.loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  const total = cabecasDaTransferencia(payload);
  if (total === 0) return recusar('sem_itens', 'destinos');
  const primeiro = payload.destinos[0];
  const retiroDoDestino = primeiro === undefined ? undefined : retiroDoPasto(pacote, primeiro.pastoId);
  const erro = erroDaAlocacao(pacote, { lote, total, alocacao, retiroDoDestino });
  if (erro !== undefined) return { ok: false, erro };
  return sucesso({ loteId: lote.id, destinos: destinosDaAlocacao({ payload, lote, alocacao }) });
}

function destinosDaAlocacao({
  payload,
  lote,
  alocacao,
}: {
  readonly payload: PayloadsDoCampo['transferencia'];
  readonly lote: LoteDoCampo;
  readonly alocacao: ReadonlyArray<AlocacaoDaTransferencia>;
}): ReadonlyArray<DestinoDaTransferencia> {
  const linhas = repartirLinhas(
    lote,
    alocacao.map(({ cabecas }) => cabecas),
  );
  return alocacao.map(({ pastoId }, posicao) => {
    const original = destinoOriginal(payload, pastoId);
    return {
      pastoId,
      juntarComLoteId: original?.juntarComLoteId ?? null,
      novoNome:
        original === undefined || original.juntarComLoteId === null
          ? nomeDoDestino({ payload, lote, pastoId, posicao })
          : null,
      linhas: linhas[posicao] ?? [],
    };
  });
}

export function transferenciaPendenteDoPasto(
  pacote: PacoteDoCampo,
  pastoId: string,
): TransferenciaPendente | undefined {
  return transferenciasPendentes(pacote).find(({ pastoDeOrigemId }) => pastoDeOrigemId === pastoId);
}
