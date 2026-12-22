import {
  erroDasMedidas,
  formatarNumeroDaMedida,
  lerNumeroDaMedida,
  type MedidaRespondida,
  type PerguntaRespondida,
  type RespostaNoComputador,
  type SituacaoDoItem,
} from '@central/dominio';

export const SEM_PASTO = '';

export type RespostaEmEdicao = {
  readonly situacao: SituacaoDoItem | null;
  readonly medidas: Readonly<Record<string, string>>;
  readonly observacao: string;
};

export function edicaoDaPergunta({ resposta }: PerguntaRespondida): RespostaEmEdicao {
  return {
    situacao: resposta?.situacao ?? null,
    medidas: Object.fromEntries(
      (resposta?.medidas ?? []).map(({ pastoId, valor }) => [
        pastoId ?? SEM_PASTO,
        formatarNumeroDaMedida(valor).replaceAll('.', ''),
      ]),
    ),
    observacao: resposta?.observacao ?? '',
  };
}

export function medidasDigitadas({ medidas }: Pick<RespostaEmEdicao, 'medidas'>): ReadonlyArray<MedidaRespondida> {
  return Object.entries(medidas).flatMap(([pasto, digitado]) => {
    const valor = lerNumeroDaMedida(digitado);
    return valor === null ? [] : [{ pastoId: pasto === SEM_PASTO ? null : pasto, valor }];
  });
}

export function medidaComErro(digitado: string): boolean {
  return digitado.trim() !== '' && lerNumeroDaMedida(digitado) === null;
}

export function faltaNaResposta(pergunta: PerguntaRespondida, edicao: RespostaEmEdicao): string | null {
  if (Object.values(edicao.medidas).some(medidaComErro)) return 'Confira a medida';
  if (erroDasMedidas(pergunta.medida, medidasDigitadas(edicao)) !== null) return 'Confira a medida';
  return edicao.situacao === null ? 'Escolha Ok, Atenção ou Problema' : null;
}

export function mesmaResposta(uma: RespostaEmEdicao, outra: RespostaEmEdicao): boolean {
  const conteudo = (edicao: RespostaEmEdicao) =>
    JSON.stringify([
      edicao.situacao,
      edicao.observacao.trim(),
      medidasDigitadas(edicao)
        .map(({ pastoId, valor }) => `${pastoId ?? ''}=${String(valor)}`)
        .toSorted(),
      Object.values(edicao.medidas).filter(medidaComErro),
    ]);
  return conteudo(uma) === conteudo(outra);
}

export function respostaParaEnviar(itemId: string, edicao: RespostaEmEdicao): ReadonlyArray<RespostaNoComputador> {
  const { situacao, observacao } = edicao;
  if (situacao === null) return [];
  return [{ itemId, situacao, medidas: medidasDigitadas(edicao), observacao: observacao.trim() }];
}
