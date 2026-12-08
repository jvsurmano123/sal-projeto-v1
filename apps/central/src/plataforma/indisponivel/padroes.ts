import { falha } from '@central/dominio';
import type { ExemplosDosPadroes, LeituraDeExemplo } from '../../funcionalidades/padroes-maxima/portas.ts';

const MOTIVO = 'A leitura ainda não vem do banco para os padrões documentais.';

function leitura<T>(): LeituraDeExemplo<T> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const exemplosDosPadroesIndisponiveis: ExemplosDosPadroes = {
  lerCategorias: leitura(),
  lerFatores: leitura(),
  lerInsumos: leitura(),
  lerModelosSanitarios: leitura(),
  lerMetas: leitura(),
  lerAlertas: leitura(),
  lerSaude: leitura(),
  lerRoteiro: leitura(),
  lerRecomendacoes: leitura(),
  lerPop: leitura(),
  lerCausasERacas: leitura(),
  lerTrilha: leitura(),
};
