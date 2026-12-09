import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-601' as const;

export function TelaCategorias() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Categorias animais</h1>
      <Indisponivel motivo="A edição das categorias ainda não está ligada ao banco." />
    </MolduraDaPagina>
  );
}
