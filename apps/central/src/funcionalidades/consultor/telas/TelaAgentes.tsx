import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { Cartao } from '../../comum';

export const prancheta = 'T-008' as const;

export function TelaAgentes() {
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Conta" titulo="Agentes conectados" />
      <Cartao>
        <h2 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
          Indisponível: falta configurar o provedor de IA
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Não há token delegado nem provedor de agente ligado. Nenhum acesso é criado ou revogado por enquanto.
        </p>
      </Cartao>
    </MolduraDaPagina>
  );
}
