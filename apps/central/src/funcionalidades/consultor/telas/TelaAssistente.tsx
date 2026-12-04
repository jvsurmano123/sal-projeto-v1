import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { Cartao } from '../../comum';

export const prancheta = 'T-110' as const;

export function TelaAssistente() {
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Só equipe Máxima · só online" titulo="Assistente">
        Enxerga só o que você enxerga · nada muda sem a sua confirmação
      </CabecalhoDaPagina>
      <Cartao>
        <h2 className="font-display text-2xl leading-[30px] font-semibold text-foreground">
          Indisponível: falta configurar o provedor de IA
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Não há provedor de IA contratado. Nenhuma pergunta é enviada e nenhuma ação é criada por enquanto.
        </p>
      </Cartao>
    </MolduraDaPagina>
  );
}
