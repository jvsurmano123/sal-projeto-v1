import type { LancamentoNaFila } from './fotoDoAparelho.ts';
import type { PayloadsDaVisita } from './payloadsDaVisita.ts';

export type RespostaDoRoteiro = PayloadsDaVisita['roteiro_item']['situacao'];

export type AcaoDaVisita = Pick<
  PayloadsDaVisita['acao_gerada'],
  'acaoId' | 'itemId' | 'titulo' | 'responsavelId' | 'prazo'
>;

export type VisitaNoAparelho = {
  readonly visitaId: string;
  readonly objetivo: string;
  readonly hora: string;
  readonly abertaEm: string;
  readonly kmInicial: number | null;
  readonly kmFinal: number | null;
  readonly respostas: Readonly<Record<string, RespostaDoRoteiro>>;
  readonly observacoes: ReadonlyArray<string>;
  readonly encerradaEm: string | null;
  readonly acoes: ReadonlyArray<AcaoDaVisita>;
};

export type ResumoDaVisita = {
  readonly respondidos: number;
  readonly problemas: number;
  readonly atencoes: number;
};

const FORA_DA_VISITA: ReadonlyArray<LancamentoNaFila['situacao']> = ['recusado', 'rejeitado', 'anulado'];

export const BYTES_POR_FOTO = 1_500_000;
const MS_POR_MINUTO = 60_000;
export const FOTOS_PARA_AVISAR_DE_ESPACO = 20;

function vazia(visitaId: string): VisitaNoAparelho {
  return {
    visitaId,
    objetivo: '',
    hora: '',
    abertaEm: '',
    kmInicial: null,
    kmFinal: null,
    respostas: {},
    observacoes: [],
    encerradaEm: null,
    acoes: [],
  };
}

function visitaIdDe(item: LancamentoNaFila): string | null {
  const { payload } = item.lancamento;
  return 'visitaId' in payload && typeof payload.visitaId === 'string' ? payload.visitaId : null;
}

type Aplicador = (visita: VisitaNoAparelho, lancamento: LancamentoNaFila['lancamento']) => VisitaNoAparelho;

const APLICADORES: Readonly<Partial<Record<LancamentoNaFila['lancamento']['tipo'], Aplicador>>> = {
  visita_aberta: (visita, { payload }) =>
    'objetivo' in payload
      ? {
          ...visita,
          objetivo: payload.objetivo,
          hora: payload.hora,
          abertaEm: payload.em,
          kmInicial: payload.kmInicial ?? visita.kmInicial,
        }
      : visita,
  odometro_inicial: (visita, { payload }) =>
    'km' in payload && typeof payload.km === 'number' ? { ...visita, kmInicial: payload.km } : visita,
  odometro_final: (visita, { payload }) =>
    visita.encerradaEm === null && 'km' in payload && typeof payload.km === 'number'
      ? { ...visita, kmFinal: payload.km }
      : visita,
  roteiro_item: (visita, { payload }) =>
    'itemId' in payload && 'fotoRef' in payload
      ? { ...visita, respostas: { ...visita.respostas, [payload.itemId]: payload.situacao } }
      : visita,
  observacao: (visita, { payload }) =>
    'texto' in payload && typeof payload.texto === 'string'
      ? { ...visita, observacoes: [...visita.observacoes, payload.texto] }
      : visita,
  acao_gerada: (visita, { payload }) =>
    'acaoId' in payload && 'responsavelId' in payload
      ? {
          ...visita,
          acoes: [
            ...visita.acoes,
            {
              acaoId: payload.acaoId,
              itemId: payload.itemId,
              titulo: payload.titulo,
              responsavelId: payload.responsavelId,
              prazo: payload.prazo,
            },
          ],
        }
      : visita,
  visita_encerrada: (visita, { payload }) =>
    'tempoNaFazendaMinutos' in payload && visita.encerradaEm === null ? { ...visita, encerradaEm: payload.em } : visita,
};

function pertenceAVisita(item: LancamentoNaFila, autorId: string): boolean {
  return item.autorId === autorId && !FORA_DA_VISITA.includes(item.situacao);
}

export function visitasNoAparelho(
  fila: ReadonlyArray<LancamentoNaFila>,
  autorId: string,
): ReadonlyArray<VisitaNoAparelho> {
  const visitas = new Map<string, VisitaNoAparelho>();
  for (const item of fila) {
    const visitaId = visitaIdDe(item);
    const aplicador = APLICADORES[item.lancamento.tipo];
    if (visitaId === null || aplicador === undefined || !pertenceAVisita(item, autorId)) continue;
    visitas.set(visitaId, aplicador(visitas.get(visitaId) ?? vazia(visitaId), item.lancamento));
  }
  return [...visitas.values()].filter((visita) => visita.abertaEm !== '');
}

export function visitaEmAndamento(visitas: ReadonlyArray<VisitaNoAparelho>): VisitaNoAparelho | null {
  return visitas.find((visita) => visita.encerradaEm === null) ?? null;
}

export function resumoDaVisita(visita: VisitaNoAparelho): ResumoDaVisita {
  const respostas = Object.values(visita.respostas);
  return {
    respondidos: respostas.length,
    problemas: respostas.filter((resposta) => resposta === 'problema').length,
    atencoes: respostas.filter((resposta) => resposta === 'atencao').length,
  };
}

export function minutosNaFazenda(abertaEm: string, agora: number): number {
  return Math.max(0, Math.floor((agora - Date.parse(abertaEm)) / MS_POR_MINUTO));
}

export function kmDaVisita(visita: Pick<VisitaNoAparelho, 'kmInicial' | 'kmFinal'>): number | null {
  if (visita.kmInicial === null || visita.kmFinal === null) return null;
  return visita.kmFinal >= visita.kmInicial ? visita.kmFinal - visita.kmInicial : null;
}

export function fotosQueCabem(livreEmBytes: number): number {
  return Math.max(0, Math.floor(livreEmBytes / BYTES_POR_FOTO));
}
