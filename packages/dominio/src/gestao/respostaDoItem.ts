export const RESPOSTAS_DO_ROTEIRO = ['ok', 'atencao', 'problema'] as const;
export const ORIGENS_DA_RESPOSTA = ['celular', 'computador'] as const;

export type SituacaoDoItem = (typeof RESPOSTAS_DO_ROTEIRO)[number];
export type OrigemDaResposta = (typeof ORIGENS_DA_RESPOSTA)[number];

export type MedidaRespondida = { readonly pastoId: string | null; readonly valor: number };

export type RespostaDoItem = {
  readonly itemId: string;
  readonly situacao: SituacaoDoItem | null;
  readonly medidas: ReadonlyArray<MedidaRespondida> | null;
  readonly observacao: string | null;
  readonly quantidadeDeFotos: number | null;
  readonly em: string;
  readonly recebidoEm: string | null;
  readonly origem: OrigemDaResposta;
};

export type RespostaNoComputador = {
  readonly itemId: string;
  readonly situacao: SituacaoDoItem;
  readonly medidas: ReadonlyArray<MedidaRespondida>;
  readonly observacao: string;
};

type HoraDaResposta = { readonly em: string; readonly recebidoEm?: string | null | undefined };

export const PALAVRA_DA_SITUACAO: Readonly<Record<SituacaoDoItem, string>> = {
  ok: 'Ok',
  atencao: 'Atenção',
  problema: 'Problema',
};

export function horaQueVale({ em, recebidoEm }: HoraDaResposta): number {
  const respondida = Date.parse(em);
  const recebida = Date.parse(recebidoEm ?? '');
  return Number.isNaN(recebida) ? respondida : Math.min(respondida, recebida);
}

export function valeSobre(chegou: HoraDaResposta | undefined, anterior: HoraDaResposta | undefined): boolean {
  if (chegou === undefined || anterior === undefined) return anterior === undefined;
  const diferenca = horaQueVale(chegou) - horaQueVale(anterior);
  return diferenca === 0 ? Date.parse(chegou.em) >= Date.parse(anterior.em) : diferenca > 0;
}
