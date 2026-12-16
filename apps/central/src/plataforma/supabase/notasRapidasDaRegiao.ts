import { sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { todas, type FalhaDaConsultaDaGestao as Falha } from './consultaDaGestao.ts';
import type { LinhasDaRegiao } from './linhasDaRegiao.ts';

export type LinhaDaNotaRapida = {
  readonly fazenda_id: string;
  readonly evento_tipo: string;
  readonly evento_id: string;
  readonly nota: number | null;
  readonly respondido_em: string;
};

export type LinhasDasNotasRapidas = {
  readonly notas: ReadonlyArray<LinhaDaNotaRapida>;
  readonly visitas: ReadonlyArray<{ readonly id: string; readonly consultor_id: string }>;
};

export type NotasRapidasDaRegiao = {
  readonly notaDasVisitas: number | null;
  readonly notasDasVisitas: number;
  readonly notaDasEntregas: number | null;
  readonly notasDasEntregas: number;
  readonly notasBaixas: number | null;
  readonly visitaDoConsultor: (consultorId: string) => number | null;
};

export const SEM_NOTAS_RAPIDAS: LinhasDasNotasRapidas = { notas: [], visitas: [] };

const DIAS_ANTES_DE_HOJE = 89;
const MINIMO_DE_NOTAS_POR_CONSULTOR = 3;
const IDS_POR_CONSULTA = 100;
const MS_POR_DIA = 86_400_000;
const NOTA_BAIXA_MAXIMA = 2;

export function inicioDaJanelaDasNotas(hoje: string): string {
  return new Date(Date.parse(hoje) - DIAS_ANTES_DE_HOJE * MS_POR_DIA).toISOString().slice(0, 10);
}

function media(notas: ReadonlyArray<number>): number | null {
  if (notas.length === 0) return null;
  return Math.round((notas.reduce((soma, nota) => soma + nota, 0) / notas.length) * 10) / 10;
}

export function notasRapidasDaRegiao(linhas: LinhasDaRegiao, lidas: LinhasDasNotasRapidas): NotasRapidasDaRegiao {
  const fazendas = new Set(linhas.fazendas.map(({ id }) => id));
  const inicio = inicioDaJanelaDasNotas(linhas.hoje);
  const validas = lidas.notas.flatMap((linha) =>
    linha.nota !== null && fazendas.has(linha.fazenda_id) && linha.respondido_em.slice(0, 10) >= inicio
      ? [{ ...linha, nota: linha.nota }]
      : [],
  );
  const visitas = validas.filter(({ evento_tipo }) => evento_tipo === 'visita');
  const entregas = validas.filter(({ evento_tipo }) => evento_tipo === 'entrega');
  const autorDaVisita = new Map(lidas.visitas.map(({ id, consultor_id }) => [id, consultor_id]));
  return {
    notaDasVisitas: media(visitas.map(({ nota }) => nota)),
    notasDasVisitas: visitas.length,
    notaDasEntregas: media(entregas.map(({ nota }) => nota)),
    notasDasEntregas: entregas.length,
    notasBaixas: validas.length === 0 ? null : validas.filter(({ nota }) => nota <= NOTA_BAIXA_MAXIMA).length,
    visitaDoConsultor: (consultorId) => {
      const dele = visitas.filter(({ evento_id }) => autorDaVisita.get(evento_id) === consultorId);
      return dele.length < MINIMO_DE_NOTAS_POR_CONSULTOR ? null : media(dele.map(({ nota }) => nota));
    },
  };
}

export async function lerNotasRapidas(
  cliente: ClienteSupabase,
  hoje: string,
): Promise<Resultado<LinhasDasNotasRapidas, Falha>> {
  const notas = await todas<LinhaDaNotaRapida>(
    cliente
      .from('nota_rapida')
      .select('fazenda_id, evento_tipo, evento_id, nota, respondido_em')
      .not('nota', 'is', null)
      .gte('respondido_em', inicioDaJanelaDasNotas(hoje)),
  );
  if (!notas.ok) return notas;
  const ids = [
    ...new Set(notas.valor.filter(({ evento_tipo }) => evento_tipo === 'visita').map(({ evento_id }) => evento_id)),
  ];
  const lotes = Array.from({ length: Math.ceil(ids.length / IDS_POR_CONSULTA) }, (_, indice) =>
    ids.slice(indice * IDS_POR_CONSULTA, (indice + 1) * IDS_POR_CONSULTA),
  );
  const lidas = await Promise.all(
    lotes.map((lote) => todas(cliente.from('visita').select('id, consultor_id').in('id', lote))),
  );
  const visitas: Array<{ readonly id: string; readonly consultor_id: string }> = [];
  for (const lida of lidas) {
    if (!lida.ok) return lida;
    visitas.push(...lida.valor);
  }
  return sucesso({ notas: notas.valor, visitas });
}
