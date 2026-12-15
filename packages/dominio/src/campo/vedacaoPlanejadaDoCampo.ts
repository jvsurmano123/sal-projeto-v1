import type { PacoteDoCampo, VedacaoDoCampo } from './pacoteDoCampo.ts';

export type VedacaoPlanejadaDoCampo = {
  readonly id: string;
  readonly pastoId: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: string;
};

type Periodo = { readonly inicio: string; readonly fim: string };

function seSobrepoem(um: Periodo, outro: Periodo): boolean {
  return um.inicio <= outro.fim && um.fim >= outro.inicio;
}

export function vedacaoPlanejadaDeHoje(
  pacote: PacoteDoCampo,
  pastoId: string,
  dia: string,
): VedacaoPlanejadaDoCampo | undefined {
  return (pacote.vedacoesPlanejadas ?? []).find(
    (planejada) => planejada.pastoId === pastoId && planejada.inicio <= dia && dia <= planejada.fim,
  );
}

export function realizadasQueSobrepoem(
  pacote: PacoteDoCampo,
  pastoId: string,
  periodo: Periodo,
): ReadonlyArray<VedacaoDoCampo> {
  return pacote.vedacoes.filter(
    (vedacao) =>
      vedacao.pastoId === pastoId &&
      vedacao.realizadoEm !== undefined &&
      vedacao.realizadoEm !== null &&
      seSobrepoem(vedacao, periodo),
  );
}

export function realizadaDoPasto(
  pacote: PacoteDoCampo,
  planejada: VedacaoPlanejadaDoCampo,
): VedacaoDoCampo | undefined {
  return realizadasQueSobrepoem(pacote, planejada.pastoId, planejada)[0];
}
