import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';
import { motivoDoPadraoSemEfeito } from '../dados/consumidoresDosPadroes.ts';

export const prancheta = 'T-603' as const;

export function TelaFatores() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Fatores e tolerâncias</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('fatores_e_tolerancias')} />
    </MolduraDaPagina>
  );
}
