import type { EventoDoRebanhoDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';

export type DecisaoDoEvento = 'aprovado' | 'rejeitado';

export type AoDecidirOEvento = (evento: EventoDoRebanhoDaTelaDeRebanho, decisao: DecisaoDoEvento) => void;

export function DecisaoDaRevisao(props: {
  readonly evento: EventoDoRebanhoDaTelaDeRebanho;
  readonly enviando: 'sim' | 'nao';
  readonly aoDecidir: AoDecidirOEvento;
  readonly podeDecidir: (evento: EventoDoRebanhoDaTelaDeRebanho) => boolean;
}) {
  const { evento } = props;
  if (evento.acao !== 'decidir-revisao') return null;
  if (!props.podeDecidir(evento)) {
    return <span className="text-[13px] text-muted-foreground">Decide o admin da fazenda ou o consultor</span>;
  }
  const descricao = `${evento.dia} · ${evento.lote}`;
  return (
    <div className="flex flex-wrap gap-2">
      <Botao
        variante="secundario"
        className="h-8 px-3"
        disabled={props.enviando === 'sim'}
        aria-label={`Aceitar o evento em revisão de ${descricao}`}
        onClick={() => {
          props.aoDecidir(evento, 'aprovado');
        }}
      >
        Aceitar
      </Botao>
      <Botao
        variante="secundario"
        className="h-8 px-3 text-destructive"
        disabled={props.enviando === 'sim'}
        aria-label={`Descartar o evento em revisão de ${descricao}`}
        onClick={() => {
          props.aoDecidir(evento, 'rejeitado');
        }}
      >
        Descartar
      </Botao>
    </div>
  );
}
