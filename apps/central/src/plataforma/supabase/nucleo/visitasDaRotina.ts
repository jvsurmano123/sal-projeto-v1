import type { DadosDasVisitasDaTelaDeRotina, VisitaDaTelaDeRotina } from '@central/aplicacao';
import { situacaoDoRelatorio, type EntregaDaVisita, type Visita } from '@central/dominio';
import { diaComSemana } from '../fazendaDoDono/formatos.ts';
import { textoDaEntrega } from './entregasDasVisitas.ts';

export type VisitaLida = {
  readonly id: string;
  readonly dia: string;
  readonly objetivo: string;
  readonly situacao: Visita['situacao'] | 'ilegivel';
  readonly consultorId: string;
};

export type LidoDasVisitas = {
  readonly visitas: readonly VisitaLida[];
  readonly nomes: ReadonlyMap<string, string>;
  readonly entregas: ReadonlyMap<string, Pick<EntregaDaVisita, 'entregueEm' | 'versao'>>;
  readonly fuso: string;
};

function relatorioDaVisita(visita: VisitaLida, { entregas, fuso }: LidoDasVisitas): VisitaDaTelaDeRotina['relatorio'] {
  const relatorio = situacaoDoRelatorio(visita, entregas.get(visita.id) ?? null);
  if (relatorio.estado === 'entregue') return { situacao: 'entregue', texto: textoDaEntrega(relatorio, fuso) };
  if (relatorio.estado === 'pendente') return { situacao: 'rascunho', texto: 'Falta entregar' };
  return { situacao: 'agendada', texto: visita.situacao === 'em_andamento' ? 'Em andamento' : 'Agendada' };
}

function visitaDaTela(visita: VisitaLida, lido: LidoDasVisitas): VisitaDaTelaDeRotina {
  return {
    id: visita.id,
    data: diaComSemana(visita.dia),
    tipo: visita.objetivo,
    quem: lido.nomes.get(visita.consultorId) ?? 'Equipe Máxima',
    relatorio: relatorioDaVisita(visita, lido),
    resultado: null,
    ...(visita.situacao === 'ilegivel' ? { falha: 'ilegivel' as const } : {}),
  };
}

export function visitasDaRotina(lido: LidoDasVisitas): DadosDasVisitasDaTelaDeRotina {
  return {
    visitas: lido.visitas
      .filter(({ situacao }) => situacao !== 'cancelada')
      .toSorted((a, b) => `${b.dia}${b.id}`.localeCompare(`${a.dia}${a.id}`))
      .map((visita) => visitaDaTela(visita, lido)),
  };
}
