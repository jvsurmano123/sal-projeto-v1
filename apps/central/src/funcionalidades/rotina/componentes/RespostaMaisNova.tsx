import type { PastoDaVisita, PerguntaRespondida } from '@central/dominio';
import { Botao } from '@central/ui';
import { textoDaResposta } from '../dados/textoDaResposta.ts';
import type { RespostaSuperada } from '../dados/useRascunhosDoRoteiro.ts';

type Props = {
  readonly pergunta: PerguntaRespondida;
  readonly pastos: ReadonlyArray<PastoDaVisita>;
  readonly superada: RespostaSuperada;
  readonly aoFicarComANova: () => void;
  readonly aoFicarComAMinha: () => void;
};

export function RespostaMaisNova(props: Props) {
  const { pergunta, superada, pastos } = props;
  return (
    <section
      aria-label={`Duas respostas de ${pergunta.pergunta}`}
      className="flex flex-col gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm"
    >
      <p className="font-semibold break-words">{pergunta.pergunta}</p>
      <p>Chegou outra resposta depois da sua, que ainda não foi salva. Escolha qual vale.</p>
      <p className="break-words">{`Chegou: ${textoDaResposta(superada.nova, pergunta, pastos)}`}</p>
      <p className="break-words">{`A sua: ${textoDaResposta(superada.minha, pergunta, pastos)}`}</p>
      <div className="flex flex-wrap gap-2">
        <Botao className="h-12" onClick={props.aoFicarComANova}>
          Ficar com a que chegou
        </Botao>
        <Botao variante="secundario" className="h-12" onClick={props.aoFicarComAMinha}>
          Usar a minha
        </Botao>
      </div>
    </section>
  );
}
