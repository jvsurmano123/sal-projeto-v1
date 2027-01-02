import type { LeitorDoRelatorioDaVisita } from '@central/aplicacao';
import type { AlertaDaFazenda } from '@central/dominio';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useRelatoriosAEntregar } from '../dados/useRelatoriosAEntregar.ts';
import { EntregasAtrasadas } from './EntregasAtrasadas.tsx';
import { RelatoriosAEntregar } from './RelatoriosAEntregar.tsx';

type Props = {
  readonly alertas: ReadonlyArray<AlertaDaFazenda>;
  readonly nomeDaFazenda: (id: string) => string;
};

function ComRelatorios(props: Props & { readonly lerVisitas: LeitorDoRelatorioDaVisita['lerVisitasSemRelatorio'] }) {
  const leitura = useRelatoriosAEntregar(props.lerVisitas);
  const { situacao } = leitura;
  const alertas = props.alertas.filter(
    ({ tipo, fazendaId }) =>
      tipo !== 'relatorio_atrasado' ||
      situacao.tipo !== 'pronta' ||
      situacao.valor.fazendasComAtrasoDeOutros.includes(fazendaId),
  );
  return (
    <>
      <RelatoriosAEntregar leitura={leitura} nomeDaFazenda={props.nomeDaFazenda} />
      <EntregasAtrasadas alertas={alertas} nomeDaFazenda={props.nomeDaFazenda} />
    </>
  );
}

export function EntregasDoDia(props: Props) {
  const { lerVisitasSemRelatorio } = useCasosDeUso().gestao;
  if (lerVisitasSemRelatorio === undefined) return <EntregasAtrasadas {...props} />;
  return <ComRelatorios {...props} lerVisitas={lerVisitasSemRelatorio} />;
}
