import type { BatidaRecenteDaTelaDeEstoque } from '@central/aplicacao';
import { Link } from 'react-router';
import { inteiroPtBr } from '../../cliente/index.ts';
import { reaisCompactos } from './formatacao.ts';

function LinhaDaBatida(props: {
  readonly batida: BatidaRecenteDaTelaDeEstoque;
  readonly podeVerReais: 'sim' | 'nao';
  readonly enderecoDasRevisoes: string;
}) {
  const { batida } = props;
  const partes = [
    batida.data,
    batida.suplemento,
    `${inteiroPtBr(batida.sacos)} sc × ${inteiroPtBr(batida.kgPorSaco)} kg`,
    ...(props.podeVerReais === 'sim' ? [`${reaisCompactos(batida.custoPorT)}/t`] : []),
  ];
  return (
    <li className="text-sm leading-7 text-foreground tabular-nums">
      {partes.join(' · ')}
      {batida.conflito === 'sim' ? (
        <>
          {' · '}
          <Link to={props.enderecoDasRevisoes} className="font-medium text-status-conflict hover:underline">
            conflito em revisão
          </Link>
        </>
      ) : null}
    </li>
  );
}

export function TabelaDeBatidas(props: {
  readonly batidas: readonly BatidaRecenteDaTelaDeEstoque[];
  readonly podeVerReais: 'sim' | 'nao';
  readonly enderecoDasRevisoes: string;
}) {
  if (props.batidas.length === 0) {
    return <p className="text-sm leading-5 text-muted-foreground">Nenhuma batida nos últimos dias.</p>;
  }
  return (
    <ul aria-label="Batidas recentes" className="flex flex-col">
      {props.batidas.map((batida) => (
        <LinhaDaBatida
          key={batida.id}
          batida={batida}
          podeVerReais={props.podeVerReais}
          enderecoDasRevisoes={props.enderecoDasRevisoes}
        />
      ))}
    </ul>
  );
}
