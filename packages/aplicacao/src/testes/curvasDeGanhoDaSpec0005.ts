import type { CurvaDeGanhoDoGrupo } from '@central/dominio';
import { curvaDeGanhoDeTeste } from '@central/dominio/testes';

const GANHO_DE_CADA_MES_DA_SPEC_0005 = {
  janeiro: 0.16,
  fevereiro: 0.18,
  marco: 0.15,
  abril: 0.09,
  maio: 0.06,
  junho: 0.05,
  julho: 0.02,
  agosto: 0.01,
  setembro: 0,
  outubro: 0.04,
  novembro: 0.09,
  dezembro: 0.15,
};

export function curvaDaSpec0005({
  grupo,
  pesoDeSaidaEmQuilos,
}: {
  readonly grupo: string;
  readonly pesoDeSaidaEmQuilos: number;
}): CurvaDeGanhoDoGrupo {
  return {
    grupo,
    curva: curvaDeGanhoDeTeste({
      ganhoAnualPorCabeca: 5.5,
      pesoDeSaidaEmQuilos,
      distribuicaoMensal: Object.values(GANHO_DE_CADA_MES_DA_SPEC_0005),
    }),
  };
}
