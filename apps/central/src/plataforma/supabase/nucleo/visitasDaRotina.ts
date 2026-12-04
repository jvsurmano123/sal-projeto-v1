import type { DadosDasVisitasDaTelaDeRotina, VisitaDaTelaDeRotina } from '@central/aplicacao';
import { diaComSemana } from '../fazendaDoDono/formatos.ts';

export type VisitaLida = {
  readonly id: string;
  readonly dia: string;
  readonly objetivo: string;
  readonly situacao: 'agendada' | 'em_andamento' | 'concluida' | 'cancelada';
  readonly relatorio: string;
  readonly consultorId: string;
};

export type LidoDasVisitas = {
  readonly visitas: readonly VisitaLida[];
  readonly nomes: ReadonlyMap<string, string>;
};

function relatorioDaVisita(visita: VisitaLida): VisitaDaTelaDeRotina['relatorio'] {
  if (visita.situacao === 'agendada') return { situacao: 'agendada', texto: 'Agendada' };
  if (visita.situacao === 'em_andamento') return { situacao: 'rascunho', texto: 'Em andamento' };
  const temRelatorio = visita.relatorio.trim() !== '';
  return {
    situacao: 'rascunho',
    texto: temRelatorio ? 'Concluída · relatório registrado' : 'Concluída · falta o relatório',
  };
}

function visitaDaTela(visita: VisitaLida, nomes: ReadonlyMap<string, string>): VisitaDaTelaDeRotina | undefined {
  if (visita.situacao === 'cancelada') return undefined;
  return {
    id: visita.id,
    data: diaComSemana(visita.dia),
    tipo: visita.objetivo,
    quem: nomes.get(visita.consultorId) ?? 'Equipe Máxima',
    relatorio: relatorioDaVisita(visita),
    resultado: null,
  };
}

export function visitasDaRotina(lido: LidoDasVisitas): DadosDasVisitasDaTelaDeRotina {
  return {
    visitas: lido.visitas
      .toSorted((a, b) => `${b.dia}${b.id}`.localeCompare(`${a.dia}${a.id}`))
      .flatMap((visita) => {
        const daTela = visitaDaTela(visita, lido.nomes);
        return daTela === undefined ? [] : [daTela];
      }),
  };
}
