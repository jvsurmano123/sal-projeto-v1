import { Vazio } from '../../comum';
import { MolduraDaVisita } from '../componentes/MolduraDaVisita.tsx';
import { RelatorioNoServidorAntigo } from '../componentes/RelatorioNoServidorAntigo.tsx';

export const prancheta = 'T-105' as const;

export function TelaRelatorioDaVisita() {
  return (
    <MolduraDaVisita titulo="Relatório de visita" contexto="relatorio">
      {(visita, aoGravar) =>
        visita.situacao === 'concluida' ? (
          <RelatorioNoServidorAntigo visita={visita} aoGravar={aoGravar} />
        ) : (
          <Vazio titulo="Ainda não há relatório">Ele abre depois do check-out da visita.</Vazio>
        )
      }
    </MolduraDaVisita>
  );
}
