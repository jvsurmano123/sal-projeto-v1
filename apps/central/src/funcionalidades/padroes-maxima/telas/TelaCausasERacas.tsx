import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-612' as const;

export function TelaCausasERacas() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Causas de morte e raças</h1>
      <Indisponivel motivo="A edição das causas de morte e raças ainda não está ligada ao banco." />
    </MolduraDaPagina>
  );
}
