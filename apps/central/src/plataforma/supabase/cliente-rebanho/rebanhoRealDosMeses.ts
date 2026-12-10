import type { FalhaDeConexao } from '@central/aplicacao';
import {
  cabecasMediasDaFazendaNaEpoca,
  falha,
  sucesso,
  type EventoDaEpoca,
  type LoteDaEpoca,
  type Resultado,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { paginar } from '../paginar.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';

const TIPOS_DO_REBANHO = ['transferencia', 'morte', 'nascimento', 'desmama', 'mudanca_categoria', 'lote_encerrado'];
const MESES_DO_ANO = 12;

type Lido<T> = Resultado<T, FalhaDeConexao>;

type Resposta<T> =
  | { readonly data: T; readonly error: null; readonly status: number }
  | { readonly data: null; readonly error: { readonly message: string }; readonly status: number };

function linhasDa<T>(resposta: Resposta<T>): Lido<T> {
  return resposta.error === null ? sucesso(resposta.data) : falha(falhaDaConsulta(resposta.status));
}

async function lerLotes(cliente: ClienteSupabase, fazendaId: string): Promise<Lido<ReadonlyArray<LoteDaEpoca>>> {
  const [lotes, composicoes] = await Promise.all([
    cliente.from('lote').select('id, criado_em').eq('fazenda_id', fazendaId),
    cliente.from('lote_composicao').select('lote_id, cabecas').eq('fazenda_id', fazendaId),
  ]);
  const l = linhasDa(lotes);
  if (!l.ok) return l;
  const c = linhasDa(composicoes);
  if (!c.ok) return c;
  const cabecas = new Map<string, number>();
  for (const linha of c.valor) cabecas.set(linha.lote_id, (cabecas.get(linha.lote_id) ?? 0) + linha.cabecas);
  return sucesso(
    l.valor.map((lote) => ({ id: lote.id, cabecasAtuais: cabecas.get(lote.id) ?? 0, criadoEm: lote.criado_em })),
  );
}

function lerEventos(
  cliente: ClienteSupabase,
  fazendaId: string,
  inicio: string,
): Promise<Lido<ReadonlyArray<EventoDaEpoca>>> {
  return paginar(async (de, ate) => {
    const lida = linhasDa(
      await cliente
        .from('evento')
        .select('id, tipo, dia_fato, payload')
        .eq('fazenda_id', fazendaId)
        .in('tipo', TIPOS_DO_REBANHO)
        .eq('situacao', 'aceito')
        .gte('dia_fato', inicio)
        .order('dia_fato')
        .order('id')
        .range(de, ate),
    );
    return lida.ok ? sucesso(lida.valor.map((evento) => ({ ...evento, diaFato: evento.dia_fato }))) : lida;
  });
}

function doisDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

function ultimoDiaDoMes(ano: number, mes: number): string {
  const dias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return `${String(ano)}-${doisDigitos(mes + 1)}-${doisDigitos(dias)}`;
}

export function reaisDosMeses(entrada: {
  readonly lotes: ReadonlyArray<LoteDaEpoca>;
  readonly eventos: ReadonlyArray<EventoDaEpoca>;
  readonly ano: number;
  readonly mesAtual: number;
  readonly cabecasAtuais: number;
}): ReadonlyArray<number | null> {
  return Array.from({ length: MESES_DO_ANO }, (_vazio, mes) => {
    if (mes > entrada.mesAtual) return null;
    if (mes === entrada.mesAtual) return entrada.cabecasAtuais > 0 ? entrada.cabecasAtuais : null;
    const media = cabecasMediasDaFazendaNaEpoca({
      lotes: entrada.lotes,
      eventos: entrada.eventos,
      inicio: `${String(entrada.ano)}-${doisDigitos(mes + 1)}-01`,
      fim: ultimoDiaDoMes(entrada.ano, mes),
    });
    return media.ok ? media.valor : null;
  });
}

export type RebanhoRealDosMeses = {
  readonly lotes: ReadonlyArray<LoteDaEpoca>;
  readonly eventos: ReadonlyArray<EventoDaEpoca>;
};

export async function lerRebanhoRealDosMeses(
  cliente: ClienteSupabase,
  fazendaId: string,
  hoje: string,
): Promise<Lido<RebanhoRealDosMeses>> {
  const ano = Number(hoje.slice(0, 4));
  const [lotes, eventos] = await Promise.all([
    lerLotes(cliente, fazendaId),
    lerEventos(cliente, fazendaId, `${String(ano)}-01-01`),
  ]);
  if (!lotes.ok) return lotes;
  if (!eventos.ok) return eventos;
  return sucesso({ lotes: lotes.valor, eventos: eventos.valor });
}
