import { idDerivado } from '../campo/apoio.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

const PASSOS_DO_DESTINO = 100;
const TAMANHO_DO_DIA = 10;
const CRIACAO_DESCONHECIDA = '0000-01-01';
const MILISSEGUNDOS_POR_DIA = 86_400_000;

export type EventoDaEpoca = {
  readonly id: string;
  readonly tipo: string;
  readonly diaFato: string;
  readonly payload: unknown;
};

export type LoteDaEpoca = {
  readonly id: string;
  readonly cabecasAtuais: number;
  readonly criadoEm?: string | null;
};

export type ErroDaEpoca = { readonly codigo: 'periodo_invalido' } | { readonly codigo: 'lote_invalido' };

function campo(payload: unknown, nome: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(nome in payload)) return null;
  return Reflect.get(payload, nome);
}

function numero(payload: unknown, nome: string): number {
  const valor = campo(payload, nome);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
}

function texto(payload: unknown, nome: string): string | null {
  const valor = campo(payload, nome);
  return typeof valor === 'string' ? valor : null;
}

function lista(payload: unknown, nome: string): ReadonlyArray<unknown> {
  const valor = campo(payload, nome);
  return Array.isArray(valor) ? valor : [];
}

function cabecasDasLinhas(linhas: ReadonlyArray<unknown>): number {
  let total = 0;
  for (const linha of linhas) total += numero(linha, 'cabecas');
  return total;
}

function diaValido(dia: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) && !Number.isNaN(Date.parse(`${dia}T00:00:00Z`));
}

function totalDoDestino(destino: unknown): number {
  return cabecasDasLinhas(lista(destino, 'linhas'));
}

function totalDosDestinos(destinos: ReadonlyArray<unknown>): number {
  let total = 0;
  for (const destino of destinos) total += totalDoDestino(destino);
  return total;
}

function movimentoDeLoteInteiro(
  evento: EventoDaEpoca,
  destinos: ReadonlyArray<unknown>,
  lotesExistentes: ReadonlyArray<string>,
): boolean {
  const primeiro = destinos[0];
  if (destinos.length !== 1 || primeiro === undefined) return false;
  if (texto(primeiro, 'juntarComLoteId') !== null) return false;
  return !lotesExistentes.includes(idDerivado(evento.id, PASSOS_DO_DESTINO));
}

function deltaDoDestino(entrada: {
  readonly evento: EventoDaEpoca;
  readonly destino: unknown;
  readonly posicao: number;
  readonly loteId: string;
}): number {
  const juntarCom = texto(entrada.destino, 'juntarComLoteId');
  const derivado = idDerivado(entrada.evento.id, (entrada.posicao + 1) * PASSOS_DO_DESTINO);
  return juntarCom === entrada.loteId || (juntarCom === null && derivado === entrada.loteId)
    ? -totalDoDestino(entrada.destino)
    : 0;
}

function deltaDaTransferencia(
  evento: EventoDaEpoca,
  loteId: string,
  lotesExistentes: ReadonlyArray<string>,
): number | null {
  const origem = texto(evento.payload, 'loteId');
  const destinos = lista(evento.payload, 'destinos');
  if (origem === null || movimentoDeLoteInteiro(evento, destinos, lotesExistentes)) return null;
  const total = totalDosDestinos(destinos);
  let nosDestinos = 0;
  for (const [posicao, destino] of destinos.entries()) {
    nosDestinos += deltaDoDestino({ evento, destino, posicao, loteId });
  }
  const delta = (origem === loteId ? total : 0) + nosDestinos;
  return delta === 0 ? null : delta;
}

function deltaDaMorte(evento: EventoDaEpoca, loteId: string): number | null {
  return texto(evento.payload, 'loteId') === loteId ? numero(evento.payload, 'cabecas') : null;
}

function deltaDoNascimento(evento: EventoDaEpoca, loteId: string): number | null {
  return texto(evento.payload, 'loteId') === loteId ? -cabecasDasLinhas(lista(evento.payload, 'linhas')) : null;
}

function deltaDaDesmama(evento: EventoDaEpoca, loteId: string): number | null {
  const total = cabecasDasLinhas(lista(evento.payload, 'linhas'));
  const origem = texto(evento.payload, 'loteId');
  const destino = texto(evento.payload, 'loteDestinoId');
  if (origem === loteId && destino !== loteId) return total;
  return destino === loteId ? -total : null;
}

function deltaDoEncerramento(evento: EventoDaEpoca, loteId: string): number | null {
  if (texto(evento.payload, 'loteId') !== loteId) return null;
  return numero(evento.payload, 'zerados') || numero(evento.payload, 'cabecas');
}

const DELTAS: Readonly<Record<string, (evento: EventoDaEpoca, loteId: string) => number | null>> = {
  morte: deltaDaMorte,
  nascimento: deltaDoNascimento,
  desmama: deltaDaDesmama,
  lote_encerrado: deltaDoEncerramento,
};

function deltaDoEvento(evento: EventoDaEpoca, loteId: string, lotesExistentes: ReadonlyArray<string>): number | null {
  if (evento.tipo === 'transferencia') return deltaDaTransferencia(evento, loteId, lotesExistentes);
  return Object.hasOwn(DELTAS, evento.tipo) ? (DELTAS[evento.tipo]?.(evento, loteId) ?? null) : null;
}

function movimentosDaEpoca(
  eventos: ReadonlyArray<EventoDaEpoca>,
  loteId: string,
  lotesExistentes: ReadonlyArray<string>,
): ReadonlyArray<{ readonly dia: string; readonly delta: number }> {
  return eventos
    .flatMap((evento) => {
      const delta = diaValido(evento.diaFato) ? deltaDoEvento(evento, loteId, lotesExistentes) : null;
      return delta === null || delta === 0 ? [] : [{ dia: evento.diaFato, delta }];
    })
    .sort((a, b) => b.dia.localeCompare(a.dia));
}

function ancoraDosMovimentos(movimentos: ReadonlyArray<{ readonly dia: string }>, fim: string): string {
  const ultimo = movimentos[0]?.dia ?? fim;
  return ultimo > fim ? ultimo : fim;
}

function avancarMovimentos(entrada: {
  readonly movimentos: ReadonlyArray<{ readonly dia: string; readonly delta: number }>;
  readonly indice: number;
  readonly dia: string;
  readonly efetivo: number;
}): { readonly efetivo: number; readonly indice: number } {
  let atual = entrada.efetivo;
  let posicao = entrada.indice;
  let movimento = entrada.movimentos[posicao];
  while (movimento !== undefined && movimento.dia >= entrada.dia) {
    atual += movimento.delta;
    posicao += 1;
    movimento = entrada.movimentos[posicao];
  }
  return { efetivo: atual, indice: posicao };
}

function somarDias(entrada: {
  readonly lote: LoteDaEpoca;
  readonly movimentos: ReadonlyArray<{ readonly dia: string; readonly delta: number }>;
  readonly inicio: string;
  readonly fim: string;
}): number {
  const criadoEm = entrada.lote.criadoEm?.slice(0, TAMANHO_DO_DIA) ?? CRIACAO_DESCONHECIDA;
  let efetivo = entrada.lote.cabecasAtuais;
  let indice = 0;
  let total = 0;
  const cursor = new Date(`${ancoraDosMovimentos(entrada.movimentos, entrada.fim)}T00:00:00Z`);
  const inicio = new Date(`${entrada.inicio}T00:00:00Z`);
  while (cursor >= inicio) {
    const dia = cursor.toISOString().slice(0, TAMANHO_DO_DIA);
    const avancado = avancarMovimentos({ movimentos: entrada.movimentos, indice, dia, efetivo });
    efetivo = avancado.efetivo;
    indice = avancado.indice;
    if (dia <= entrada.fim && dia >= criadoEm) total += Math.max(0, efetivo);
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return total;
}

export function animaisDiaDoLoteNaEpoca(entrada: {
  readonly lote: LoteDaEpoca;
  readonly eventos: ReadonlyArray<EventoDaEpoca>;
  readonly lotesExistentes: ReadonlyArray<string>;
  readonly inicio: string;
  readonly fim: string;
}): Resultado<number, ErroDaEpoca> {
  if (!diaValido(entrada.inicio) || !diaValido(entrada.fim) || entrada.inicio > entrada.fim) {
    return falha({ codigo: 'periodo_invalido' });
  }
  if (!Number.isFinite(entrada.lote.cabecasAtuais) || entrada.lote.cabecasAtuais < 0) {
    return falha({ codigo: 'lote_invalido' });
  }
  return sucesso(
    somarDias({
      lote: entrada.lote,
      movimentos: movimentosDaEpoca(entrada.eventos, entrada.lote.id, entrada.lotesExistentes),
      inicio: entrada.inicio,
      fim: entrada.fim,
    }),
  );
}

function diasDoPeriodo(inicio: string, fim: string): number {
  return Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / MILISSEGUNDOS_POR_DIA) + 1;
}

export function cabecasMediasDaFazendaNaEpoca(entrada: {
  readonly lotes: ReadonlyArray<LoteDaEpoca>;
  readonly eventos: ReadonlyArray<EventoDaEpoca>;
  readonly inicio: string;
  readonly fim: string;
}): Resultado<number | null, ErroDaEpoca> {
  const lotesExistentes = entrada.lotes.map((lote) => lote.id);
  let animaisDia = 0;
  for (const lote of entrada.lotes) {
    const calculado = animaisDiaDoLoteNaEpoca({
      lote,
      eventos: entrada.eventos,
      lotesExistentes,
      inicio: entrada.inicio,
      fim: entrada.fim,
    });
    if (!calculado.ok) return calculado;
    animaisDia += calculado.valor;
  }
  return sucesso(animaisDia > 0 ? Math.round(animaisDia / diasDoPeriodo(entrada.inicio, entrada.fim)) : null);
}
