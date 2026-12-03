import type {
  EventoDoPacote,
  ItemSanitarioDoCampo,
  LoteDoCampo,
  PacoteDoCampo,
  TratoDoCampo,
} from './pacoteDoCampo.ts';

const FIM_DO_ANO_NO_DIA = 4;
const FIM_DO_MES_NO_DIA = 7;

export function eventosValidos(pacote: PacoteDoCampo, tipo: string): ReadonlyArray<EventoDoPacote> {
  return pacote.eventos.filter(
    (evento) => evento.tipo === tipo && evento.situacao !== 'rejeitado' && evento.situacao !== 'anulado',
  );
}

export function numeroDoPayload(evento: EventoDoPacote, campo: string): number {
  const valor = evento.payload[campo];
  return typeof valor === 'number' ? valor : 0;
}

export function cabecasPrevistasNoItem(item: ItemSanitarioDoCampo, lote: LoteDoCampo): number {
  return lote.composicao
    .filter(({ categoriaId }) => categoriaId === item.categoriaId)
    .reduce((soma, { cabecas }) => soma + cabecas, 0);
}

export function cabecasAplicadas(pacote: PacoteDoCampo, item: ItemSanitarioDoCampo, lote: LoteDoCampo): number {
  return eventosValidos(pacote, 'aplicacao_sanitaria')
    .filter(
      ({ payload, diaFato }) =>
        payload['itemId'] === item.id &&
        payload['loteId'] === lote.id &&
        diaFato.slice(0, FIM_DO_ANO_NO_DIA) === String(item.ano),
    )
    .reduce((soma, evento) => soma + numeroDoPayload(evento, 'cabecas'), 0);
}

export function faltaNoSanitario(pacote: PacoteDoCampo, item: ItemSanitarioDoCampo, lote: LoteDoCampo): number {
  return Math.max(0, cabecasPrevistasNoItem(item, lote) - cabecasAplicadas(pacote, item, lote));
}

export type SanitarioDoLote = {
  readonly item: ItemSanitarioDoCampo;
  readonly lote: LoteDoCampo;
  readonly previstas: number;
  readonly aplicadas: number;
  readonly faltam: number;
  readonly situacao: 'feita' | 'parcial' | 'a_fazer' | 'atrasada';
};

const DIGITOS_DO_MES = 2;

function mesDoItem({ ano, mes }: ItemSanitarioDoCampo): string {
  return `${String(ano)}-${String(mes).padStart(DIGITOS_DO_MES, '0')}`;
}

export function sanitarioDoMes(pacote: PacoteDoCampo, hoje: string): ReadonlyArray<SanitarioDoLote> {
  const mes = hoje.slice(0, FIM_DO_MES_NO_DIA);
  return pacote.calendarioSanitario
    .filter((item) => mesDoItem(item) <= mes)
    .flatMap((item) =>
      pacote.lotes.filter(({ ativo }) => ativo).map((lote) => preverNoLote(pacote, { item, lote }, mes)),
    )
    .filter(({ previstas, item, faltam }) => previstas > 0 && (ehDoMes(item, mes) || faltam > 0));
}

function ehDoMes(item: ItemSanitarioDoCampo, mes: string): boolean {
  return mesDoItem(item) === mes;
}

function preverNoLote(
  pacote: PacoteDoCampo,
  { item, lote }: { readonly item: ItemSanitarioDoCampo; readonly lote: LoteDoCampo },
  mes: string,
): SanitarioDoLote {
  const previstas = cabecasPrevistasNoItem(item, lote);
  const aplicadas = cabecasAplicadas(pacote, item, lote);
  const faltam = Math.max(0, previstas - aplicadas);
  return {
    item,
    lote,
    previstas,
    aplicadas,
    faltam,
    situacao: situacaoDoItem(faltam, aplicadas, ehDoMes(item, mes) ? 'no_mes' : 'passou'),
  };
}

function situacaoDoItem(faltam: number, aplicadas: number, prazo: 'no_mes' | 'passou'): SanitarioDoLote['situacao'] {
  if (faltam === 0) return 'feita';
  if (prazo === 'passou') return 'atrasada';
  return aplicadas > 0 ? 'parcial' : 'a_fazer';
}

export function areaJaFeitaDoTrato(pacote: PacoteDoCampo, trato: TratoDoCampo): number {
  return executadosDoTrato(pacote, trato).reduce((soma, evento) => soma + numeroDoPayload(evento, 'areaFeitaHa'), 0);
}

export function quilosJaUsadosNoTrato(pacote: PacoteDoCampo, trato: TratoDoCampo): number {
  return executadosDoTrato(pacote, trato).reduce((soma, evento) => soma + numeroDoPayload(evento, 'quantidadeKg'), 0);
}

function executadosDoTrato(pacote: PacoteDoCampo, trato: TratoDoCampo): ReadonlyArray<EventoDoPacote> {
  return eventosValidos(pacote, 'trato_executado').filter(
    ({ payload }) => payload['operacaoId'] === trato.operacaoId && payload['pastoId'] === trato.pastoId,
  );
}

export function chuvaDoMes(pacote: PacoteDoCampo, pluviometroId: string, hoje: string): number {
  return eventosValidos(pacote, 'chuva')
    .filter(({ diaFato }) => diaFato.startsWith(hoje.slice(0, FIM_DO_MES_NO_DIA)))
    .flatMap(({ payload }): ReadonlyArray<unknown> => (Array.isArray(payload['leituras']) ? payload['leituras'] : []))
    .reduce<number>((soma, leitura) => soma + milimetrosDa(leitura, pluviometroId), 0);
}

function milimetrosDa(leitura: unknown, pluviometroId: string): number {
  if (typeof leitura !== 'object' || leitura === null) return 0;
  if (!('pluviometroId' in leitura) || leitura.pluviometroId !== pluviometroId) return 0;
  return 'milimetros' in leitura && typeof leitura.milimetros === 'number' ? leitura.milimetros : 0;
}

export function comentariosDaAcao(pacote: PacoteDoCampo, acaoId: string): ReadonlyArray<EventoDoPacote> {
  return eventosValidos(pacote, 'acao_comentada').filter(({ payload }) => payload['acaoId'] === acaoId);
}
