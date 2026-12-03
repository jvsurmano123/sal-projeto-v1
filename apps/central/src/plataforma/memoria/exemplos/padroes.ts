import type { ExemplosDosPadroes } from '../../../funcionalidades/padroes-maxima/portas.ts';
import { leituraDeExemplo } from './leituraDeExemplo.ts';
import { categoriasDeExemplo, fatoresDeExemplo } from './padroesDasCategorias.ts';
import { metasDeExemplo } from './padroesDasMetas.ts';
import {
  alertasDeExemplo,
  insumosDeExemplo,
  modelosSanitariosDeExemplo,
  recomendacoesDeExemplo,
} from './padroesDasTabelas.ts';
import {
  causasERacasDeExemplo,
  popDeExemplo,
  roteiroDeExemplo,
  saudeDeExemplo,
  trilhaDeExemplo,
} from './padroesDosEditores.ts';

export const exemplosDosPadroes: ExemplosDosPadroes = {
  lerCategorias: leituraDeExemplo(categoriasDeExemplo),
  lerFatores: leituraDeExemplo(fatoresDeExemplo),
  lerInsumos: leituraDeExemplo(insumosDeExemplo),
  lerModelosSanitarios: leituraDeExemplo(modelosSanitariosDeExemplo),
  lerMetas: leituraDeExemplo(metasDeExemplo),
  lerAlertas: leituraDeExemplo(alertasDeExemplo),
  lerSaude: leituraDeExemplo(saudeDeExemplo),
  lerRoteiro: leituraDeExemplo(roteiroDeExemplo),
  lerRecomendacoes: leituraDeExemplo(recomendacoesDeExemplo),
  lerPop: leituraDeExemplo(popDeExemplo),
  lerCausasERacas: leituraDeExemplo(causasERacasDeExemplo),
  lerTrilha: leituraDeExemplo(trilhaDeExemplo),
};
