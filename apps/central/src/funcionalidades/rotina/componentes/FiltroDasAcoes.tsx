import type { AcaoDoPlano } from '@central/dominio';
import { Filtros } from '../../comum';
import { estaVencida } from '../textos.ts';

export type FiltroDeAcoes = 'abertas' | 'vencidas' | 'a_validar' | 'encerradas';

const FILTROS = [
  { valor: 'a_validar', rotulo: 'Para validar' },
  { valor: 'abertas', rotulo: 'Abertas' },
  { valor: 'vencidas', rotulo: 'Vencidas' },
  { valor: 'encerradas', rotulo: 'Validadas e canceladas' },
] as const;

export function filtrarAcoes(acoes: ReadonlyArray<AcaoDoPlano>, filtro: FiltroDeAcoes, hoje: string) {
  return acoes.filter((acao) => {
    switch (filtro) {
      case 'abertas':
        return acao.situacao === 'aberta';
      case 'vencidas':
        return estaVencida(acao, hoje);
      case 'a_validar':
        return acao.situacao === 'feita';
      case 'encerradas':
        return acao.situacao === 'validada' || acao.situacao === 'cancelada';
    }
  });
}

export function FiltroDasAcoes(props: {
  readonly ativo: FiltroDeAcoes;
  readonly acoes: ReadonlyArray<AcaoDoPlano>;
  readonly hoje: string;
  readonly aoMudar: (filtro: FiltroDeAcoes) => void;
}) {
  const opcoes = FILTROS.map(({ valor, rotulo }) => ({
    valor,
    rotulo:
      valor === 'encerradas' ? rotulo : `${rotulo} · ${String(filtrarAcoes(props.acoes, valor, props.hoje).length)}`,
  }));
  return <Filtros rotulo="Filtrar ações" opcoes={opcoes} ativo={props.ativo} aoMudar={props.aoMudar} />;
}
