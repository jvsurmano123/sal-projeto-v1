import type { ExemplosDaGestao } from '../../../funcionalidades/gestao-regional/portas.ts';
import { aprovacoesDeExemplo } from './gestaoDasAprovacoes.ts';
import { carteiraDaRegiaoDeExemplo, equipeDeExemplo } from './gestaoDaEquipe.ts';
import { distribuicaoDeExemplo, relatorioGerencialDeExemplo, satisfacaoDeExemplo } from './gestaoDaSatisfacao.ts';
import { capacidadeEMargemDeExemplo, custoDeIaDeExemplo } from './gestaoDosCustos.ts';
import { nucleoDaRegiaoDeExemplo } from './gestaoDoNucleo.ts';
import { pessoasDaEquipeMaximaDeExemplo } from './gestaoDasPessoas.ts';
import { leituraDeExemplo } from './leituraDeExemplo.ts';

export const exemplosDaGestao: ExemplosDaGestao = {
  lerEquipe: leituraDeExemplo(equipeDeExemplo),
  lerCarteiraDaRegiao: leituraDeExemplo(carteiraDaRegiaoDeExemplo),
  lerNucleoDaRegiao: leituraDeExemplo(nucleoDaRegiaoDeExemplo),
  lerAprovacoes: leituraDeExemplo(aprovacoesDeExemplo),
  lerCapacidadeEMargem: leituraDeExemplo(capacidadeEMargemDeExemplo),
  lerSatisfacao: leituraDeExemplo(satisfacaoDeExemplo),
  lerDistribuicao: leituraDeExemplo(distribuicaoDeExemplo),
  lerRelatorioGerencial: leituraDeExemplo(relatorioGerencialDeExemplo),
  lerCustoDeIa: leituraDeExemplo(custoDeIaDeExemplo),
  lerRegioes: leituraDeExemplo([{ id: 'centro-oeste', nome: 'Centro-Oeste' }]),
  lerPessoasDaEquipeMaxima: leituraDeExemplo(pessoasDaEquipeMaximaDeExemplo),
};
