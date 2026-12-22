import { PALAVRA_DA_SITUACAO, textoDaMedida, type PastoDaVisita, type PerguntaRespondida } from '@central/dominio';
import { Botao } from '@central/ui';
import { medidasDigitadas, type RespostaEmEdicao } from '../dados/respostasEmEdicao.ts';
import type { RespostaSuperada } from '../dados/useRascunhosDoRoteiro.ts';

type Props = {
  readonly pergunta: PerguntaRespondida;
  readonly pastos: ReadonlyArray<PastoDaVisita>;
  readonly superada: RespostaSuperada;
  readonly aoFicarComANova: () => void;
  readonly aoFicarComAMinha: () => void;
};

function textoDaResposta(edicao: RespostaEmEdicao, { pergunta, pastos }: Props): string {
  const medidas = medidasDigitadas(edicao).map(({ pastoId, valor }) => {
    const pasto = pastos.find(({ id }) => id === pastoId)?.nome;
    const medida = textoDaMedida(pergunta.medida, valor);
    return pasto === undefined ? medida : `${pasto}: ${medida}`;
  });
  const situacao = edicao.situacao === null ? 'Sem resposta' : PALAVRA_DA_SITUACAO[edicao.situacao];
  return [situacao, ...medidas, edicao.observacao.trim()].filter((texto) => texto !== '').join(' · ');
}

export function RespostaMaisNova(props: Props) {
  const { pergunta, superada } = props;
  return (
    <section
      aria-label={`Duas respostas de ${pergunta.pergunta}`}
      className="flex flex-col gap-2 border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm"
    >
      <p className="font-semibold break-words">{pergunta.pergunta}</p>
      <p>Chegou outra resposta depois da sua, que ainda não foi salva. Escolha qual vale.</p>
      <p className="break-words">{`Chegou: ${textoDaResposta(superada.nova, props)}`}</p>
      <p className="break-words">{`A sua: ${textoDaResposta(superada.minha, props)}`}</p>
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
