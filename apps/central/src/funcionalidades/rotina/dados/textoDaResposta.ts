import { PALAVRA_DA_SITUACAO, textoDaMedida, type PastoDaVisita, type PerguntaRespondida } from '@central/dominio';
import { medidasDigitadas, type RespostaEmEdicao } from './respostasEmEdicao.ts';

export function textoDaResposta(
  { situacao, medidas, observacao }: RespostaEmEdicao,
  pergunta: Pick<PerguntaRespondida, 'medida'> | undefined,
  pastos: ReadonlyArray<PastoDaVisita>,
): string {
  const medidos = Object.entries(medidas).map(([pastoId, digitado]) => {
    const [lida] = medidasDigitadas({ medidas: { [pastoId]: digitado } });
    const medida = lida === undefined ? digitado.trim() : textoDaMedida(pergunta?.medida ?? null, lida.valor);
    const pasto = pastos.find(({ id }) => id === pastoId)?.nome;
    return pasto === undefined || medida === '' ? medida : `${pasto}: ${medida}`;
  });
  const palavra = situacao === null ? 'Sem resposta' : PALAVRA_DA_SITUACAO[situacao];
  return [palavra, ...medidos, observacao.trim()].filter((texto) => texto !== '').join(' · ');
}
