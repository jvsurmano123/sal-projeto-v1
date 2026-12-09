import { MolduraDaPagina } from '../../casca';
import { Indisponivel } from '../../comum';
import { motivoDoPadraoSemEfeito } from '../dados/consumidoresDosPadroes.ts';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

export function TelaInsumos() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Insumos e embalagens</h1>
      <Indisponivel motivo="A edição de insumos ainda não está ligada ao banco." />
    </MolduraDaPagina>
  );
}

export function TelaModelosSanitarios() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Modelos sanitários</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('modelos_sanitarios')} />
    </MolduraDaPagina>
  );
}

export function TelaAlertas() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Alertas e prazos</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('alertas')} />
    </MolduraDaPagina>
  );
}

export function TelaRecomendacoes() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Recomendações padrão</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('recomendacoes')} />
    </MolduraDaPagina>
  );
}
