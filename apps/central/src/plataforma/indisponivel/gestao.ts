import { falha } from '@central/dominio';
import type { ExemplosDaGestao, LeituraDeExemplo } from '../../funcionalidades/gestao-regional/portas.ts';

const MOTIVO = 'A leitura ainda não vem do banco para esta tela da gestão.';

function leitura<T>(): LeituraDeExemplo<T> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const exemplosDaGestaoIndisponiveis: ExemplosDaGestao = {
  lerEquipe: leitura(),
  lerCarteiraDaRegiao: leitura(),
  lerNucleoDaRegiao: leitura(),
  lerAprovacoes: leitura(),
  lerCapacidadeEMargem: leitura(),
  lerSatisfacao: leitura(),
  lerDistribuicao: leitura(),
  lerRelatorioGerencial: leitura(),
  lerCustoDeIa: leitura(),
  lerRegioes: leitura(),
  lerPessoasDaEquipeMaxima: leitura(),
};
