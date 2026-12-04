import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';

export const prancheta = 'T-612' as const;

export function TelaCausasERacas() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Causas de morte e raças</h1>
      <Indisponivel motivo="Aguarda decisão do dono (pergunta 8 do doc): publicar uma nova versão das causas e raças sem quebrar os vínculos da v1." />
    </MolduraDaPagina>
  );
}
