import { MolduraDaVisita } from '../componentes/MolduraDaVisita.tsx';
import { VisitaNoServidorAntigo } from '../componentes/VisitaNoServidorAntigo.tsx';

export const prancheta = 'T-104' as const;

export function TelaVisita() {
  return (
    <MolduraDaVisita titulo="Visita">
      {(visita, aoGravar) => <VisitaNoServidorAntigo visita={visita} aoGravar={aoGravar} />}
    </MolduraDaVisita>
  );
}
