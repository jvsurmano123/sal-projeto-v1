import { DIAS_DO_ANO, type Dias } from '../compartilhado/dias.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import {
  ehNaoNegativo,
  ehPositivo,
  encontrarCampoInvalido,
  type RegraDoNumero,
  type RegrasDosCampos,
} from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { KgMsPorHa } from './kgMsPorHa.ts';

export type AlturasDeManejo = { readonly entradaEmCm: number; readonly saidaEmCm: number };

export type ParametrosDaForrageiraInformados = {
  readonly producaoPotencial: number;
  readonly diferimento: number;
  readonly densidadeEmKgMsPorCm: number;
  readonly diasDeSafra: number;
  readonly alturas: AlturasDeManejo | 'sem_altura';
};

type CamposDaForrageira = {
  readonly producaoPotencial: KgMsPorHa;
  readonly diferimento: KgMsPorHa;
  readonly densidadeEmKgMsPorCm: number;
  readonly diasDeSafra: Dias;
  readonly alturas: AlturasDeManejo | 'sem_altura';
};

export type ParametrosDaForrageira = Marca<CamposDaForrageira, 'ParametrosDaForrageira'>;

type CampoNumericoDaForrageira = Exclude<keyof ParametrosDaForrageiraInformados, 'alturas'>;

export type ErroDeParametrosDaForrageira =
  | {
      readonly codigo: 'parametro_da_forrageira_invalido';
      readonly campo: CampoNumericoDaForrageira;
      readonly informado: number;
    }
  | {
      readonly codigo: 'diferimento_acima_da_producao_potencial';
      readonly diferimento: number;
      readonly producaoPotencial: number;
    }
  | ({ readonly codigo: 'alturas_de_manejo_invalidas' } & AlturasDeManejo);

const ehDiasDeSafra: RegraDoNumero = (informado) =>
  Number.isInteger(informado) && informado >= 1 && informado < DIAS_DO_ANO;

const REGRAS_DA_FORRAGEIRA: RegrasDosCampos<CampoNumericoDaForrageira> = [
  ['producaoPotencial', ehPositivo],
  ['diferimento', ehNaoNegativo],
  ['densidadeEmKgMsPorCm', ehPositivo],
  ['diasDeSafra', ehDiasDeSafra],
];

export function criarParametrosDaForrageira(
  informado: ParametrosDaForrageiraInformados,
): Resultado<ParametrosDaForrageira, ErroDeParametrosDaForrageira> {
  const campo = encontrarCampoInvalido(informado, REGRAS_DA_FORRAGEIRA);
  if (campo !== undefined) {
    return falha({ codigo: 'parametro_da_forrageira_invalido', campo, informado: informado[campo] });
  }
  const { producaoPotencial, diferimento, alturas } = informado;
  if (diferimento > producaoPotencial) {
    return falha({ codigo: 'diferimento_acima_da_producao_potencial', diferimento, producaoPotencial });
  }
  if (alturas !== 'sem_altura' && !saoAlturasDeManejoValidas(alturas)) {
    return falha({ codigo: 'alturas_de_manejo_invalidas', ...alturas });
  }
  return sucesso(montarParametrosDaForrageira(informado));
}

function saoAlturasDeManejoValidas({ entradaEmCm, saidaEmCm }: AlturasDeManejo): boolean {
  return ehPositivo(saidaEmCm) && Number.isFinite(entradaEmCm) && entradaEmCm > saidaEmCm;
}

function montarParametrosDaForrageira(informado: ParametrosDaForrageiraInformados): ParametrosDaForrageira {
  const { alturas } = informado;
  return marcar<CamposDaForrageira, 'ParametrosDaForrageira'>({
    producaoPotencial: marcar<number, 'KgMsPorHa'>(informado.producaoPotencial),
    diferimento: marcar<number, 'KgMsPorHa'>(informado.diferimento),
    densidadeEmKgMsPorCm: informado.densidadeEmKgMsPorCm,
    diasDeSafra: marcar<number, 'Dias'>(informado.diasDeSafra),
    alturas: alturas === 'sem_altura' ? alturas : { entradaEmCm: alturas.entradaEmCm, saidaEmCm: alturas.saidaEmCm },
  });
}
