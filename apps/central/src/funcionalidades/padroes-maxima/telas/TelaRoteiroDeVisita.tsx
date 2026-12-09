import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';
import { motivoDoPadraoSemEfeito } from '../dados/consumidoresDosPadroes.ts';

export const prancheta = 'T-609' as const;

export function TelaRoteiroDeVisita() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Roteiro de visita</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('roteiro_de_visita')} />
    </MolduraDaPagina>
  );
}
