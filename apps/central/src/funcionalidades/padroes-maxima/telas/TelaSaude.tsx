import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';
import { motivoDoPadraoSemEfeito } from '../dados/consumidoresDosPadroes.ts';

export const prancheta = 'T-608' as const;

export function TelaSaude() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Nota de saúde e tempos padrão</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('saude')} />
    </MolduraDaPagina>
  );
}
