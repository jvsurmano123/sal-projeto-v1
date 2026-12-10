import {
  VERSAO_REGRA_DO_BALANCO_FORRAGEIRO,
  type BalancoForrageiro,
  type BalancoForrageiroMensal,
  type MesDaCargaSuporte,
  type CalendarioDasEpocas,
  type Epoca,
  type MesDoAno,
  type PremissaDoLote,
  type VersoesUsadas,
} from '@central/dominio';
import type { AvisoDaConsulta } from '../pastagem/avisosDaLotacao.ts';
import type { PadroesVigentes } from '../pastagem/portas.ts';
import type { CurvaDisponivel, LoteDoPlanejamento } from './lotesDoPlanejamento.ts';
import type { PremissasDaFazenda } from './premissasDaFazenda.ts';

export type EpocaDoPlanejamento = { readonly meses: readonly MesDoAno[]; readonly diasDaEpoca: number };

export type AvisoDoPlanejamentoForrageiro =
  AvisoDaConsulta | { readonly codigo: 'categoria_a_revisar'; readonly loteId: string; readonly cabecas: number };

export type PastosNaConta = {
  readonly naConta: number;
  readonly total: number;
  readonly comVedacao: number;
};

export type PlanejamentoForrageiroConsultado = {
  readonly ano: number;
  readonly epocas: Readonly<Record<Epoca, EpocaDoPlanejamento>>;
  readonly balanco: BalancoForrageiro;
  readonly balancoMensal: BalancoForrageiroMensal;
  readonly cargaSuporteMensal: ReadonlyArray<MesDaCargaSuporte> | null;
  readonly premissas: ReadonlyArray<PremissaDoLote>;
  readonly pastosSemParametros: number;
  readonly pastos: PastosNaConta;
  readonly premissasDaFazenda: PremissasDaFazenda;
  readonly lotes: ReadonlyArray<LoteDoPlanejamento>;
  readonly curvasDeGanho: ReadonlyArray<CurvaDisponivel>;
  readonly avisos: ReadonlyArray<AvisoDoPlanejamentoForrageiro>;
  readonly versoesUsadas: VersoesUsadas;
};

export type ConteudoDoPlanejamentoForrageiro = {
  readonly planejamento: PlanejamentoForrageiroConsultado;
  readonly recomendacao: string;
};

export type PartesDoPlanejamento = Omit<PlanejamentoForrageiroConsultado, 'ano' | 'epocas' | 'versoesUsadas'> & {
  readonly calendario: CalendarioDasEpocas;
  readonly padroes: PadroesVigentes;
};

export function montarPlanejamentoForrageiro(partes: PartesDoPlanejamento): PlanejamentoForrageiroConsultado {
  const { calendario, padroes, ...resultado } = partes;
  const { aguas, seca } = calendario.epocas;
  return {
    ano: calendario.ano,
    epocas: {
      aguas: { meses: aguas.meses, diasDaEpoca: aguas.diasDaEpoca },
      seca: { meses: seca.meses, diasDaEpoca: seca.diasDaEpoca },
    },
    ...resultado,
    versoesUsadas: {
      padroes: [
        { tipo: 'forrageiras', numero: padroes.forrageiras.versao },
        { tipo: 'parametros_manejo', numero: padroes.parametrosDeManejo.versao },
        { tipo: 'categorias', numero: padroes.categorias.versao },
      ],
      regra: VERSAO_REGRA_DO_BALANCO_FORRAGEIRO,
    },
  };
}
