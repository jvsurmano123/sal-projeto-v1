import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { DONOS_DA_FAZENDA, exigirPapel, type ContextoDoComando, type RecusaDoComando } from './registro.ts';

export const NOTA_MAXIMA_DO_NPS = 10;
const PROMOTOR = 9;
const DETRATOR = 6;
const CEM = 100;

export type RespostaDeSatisfacao = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly nota: number;
  readonly comentario: string;
  readonly respondenteId: string;
  readonly respondidoEm: string;
};

export type ComandoDaSatisfacao = {
  readonly tipo: 'responder';
  readonly resposta: Pick<RespostaDeSatisfacao, 'id' | 'fazendaId' | 'nota' | 'comentario'>;
};

export type RecusaDaSatisfacao = RecusaDoComando | { readonly codigo: 'nota_fora_da_escala' };

const QUEM_RESPONDE = [...DONOS_DA_FAZENDA, 'gerente'] as const;

export function notaDoNpsValida(nota: number): boolean {
  return Number.isInteger(nota) && nota >= 0 && nota <= NOTA_MAXIMA_DO_NPS;
}

export const NOTA_MINIMA_DA_NOTA_RAPIDA = 1;
export const NOTA_MAXIMA_DA_NOTA_RAPIDA = 5;

export type EventoAvaliado = 'visita' | 'entrega';

export type NotaRapida = {
  readonly id: string;
  readonly fazendaId: string;
  readonly evento: EventoAvaliado;
  readonly eventoId: string;
  readonly nota: number | null;
};

export function notaRapidaValida(nota: number | null): boolean {
  if (nota === null) return true;
  return Number.isInteger(nota) && nota >= NOTA_MINIMA_DA_NOTA_RAPIDA && nota <= NOTA_MAXIMA_DA_NOTA_RAPIDA;
}

export function decidirNotaRapida(
  nota: NotaRapida,
  { autor }: Pick<ContextoDoComando, 'autor'>,
): Resultado<NotaRapida, RecusaDaSatisfacao> {
  const permitido = exigirPapel(autor, nota.fazendaId, QUEM_RESPONDE);
  if (!permitido.ok) return permitido;
  if (!notaRapidaValida(nota.nota)) return falha({ codigo: 'nota_fora_da_escala' });
  return sucesso(nota);
}

export function decidirSatisfacao(
  atual: RespostaDeSatisfacao | null,
  { resposta }: ComandoDaSatisfacao,
  { autor, agora }: ContextoDoComando,
): Resultado<RespostaDeSatisfacao, RecusaDaSatisfacao> {
  const permitido = exigirPapel(autor, resposta.fazendaId, QUEM_RESPONDE);
  if (!permitido.ok) return permitido;
  if (atual !== null) return falha({ codigo: 'situacao_nao_permite' });
  if (!notaDoNpsValida(resposta.nota)) return falha({ codigo: 'nota_fora_da_escala' });
  return sucesso({
    ...resposta,
    comentario: resposta.comentario.trim(),
    versao: 1,
    respondenteId: autor.id,
    respondidoEm: agora,
  });
}

export type ResumoDoNps = {
  readonly nps: number;
  readonly respostas: number;
  readonly promotores: number;
  readonly neutros: number;
  readonly detratores: number;
};

function percentual(parte: number, total: number): number {
  return Math.round((parte / total) * CEM);
}

export function resumirNps(notas: ReadonlyArray<number>): ResumoDoNps | null {
  if (notas.length === 0) return null;
  const promotores = notas.filter((nota) => nota >= PROMOTOR).length;
  const detratores = notas.filter((nota) => nota <= DETRATOR).length;
  const neutros = notas.length - promotores - detratores;
  return {
    nps: Math.round(((promotores - detratores) / notas.length) * CEM),
    respostas: notas.length,
    promotores: percentual(promotores, notas.length),
    neutros: percentual(neutros, notas.length),
    detratores: percentual(detratores, notas.length),
  };
}

const INICIO_DO_MES = 5;
const FIM_DO_MES = 7;
const FIM_DO_ANO = 4;
const MESES_DO_TRIMESTRE = 3;

export function trimestreDoDia(dia: string): string {
  const mes = Number(dia.slice(INICIO_DO_MES, FIM_DO_MES));
  return `${dia.slice(0, FIM_DO_ANO)}-T${String(Math.ceil(mes / MESES_DO_TRIMESTRE))}`;
}
