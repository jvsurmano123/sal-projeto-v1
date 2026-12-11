import type { Resultado } from '@central/dominio';
import type { AprovacoesDeExemplo } from './tiposDasAprovacoes.ts';
import type {
  CapacidadeEMargemDeExemplo,
  CustoDeIaDeExemplo,
  DistribuicaoDeExemplo,
  RelatorioGerencialDeExemplo,
  SatisfacaoDeExemplo,
} from './tiposDosCustos.ts';
import type {
  CarteiraDaRegiaoDeExemplo,
  EquipeDeExemplo,
  NucleoDaRegiaoDeExemplo,
  PessoasDaEquipeMaximaDeExemplo,
} from './tipos.ts';

export type * from './tipos.ts';
export type * from './tiposDasAprovacoes.ts';
export type * from './tiposDosCustos.ts';

export type LeituraDeExemplo<T> = () => Promise<Resultado<T, { readonly codigo: string }>>;

export type ExemplosDaGestao = {
  readonly lerEquipe: LeituraDeExemplo<EquipeDeExemplo>;
  readonly lerCarteiraDaRegiao: LeituraDeExemplo<CarteiraDaRegiaoDeExemplo>;
  readonly lerNucleoDaRegiao: LeituraDeExemplo<NucleoDaRegiaoDeExemplo>;
  readonly lerAprovacoes: LeituraDeExemplo<AprovacoesDeExemplo>;
  readonly lerCapacidadeEMargem: LeituraDeExemplo<CapacidadeEMargemDeExemplo>;
  readonly lerSatisfacao: LeituraDeExemplo<SatisfacaoDeExemplo>;
  readonly lerDistribuicao: LeituraDeExemplo<DistribuicaoDeExemplo>;
  readonly lerRelatorioGerencial: LeituraDeExemplo<RelatorioGerencialDeExemplo>;
  readonly lerCustoDeIa: LeituraDeExemplo<CustoDeIaDeExemplo>;
  readonly lerPessoasDaEquipeMaxima: LeituraDeExemplo<PessoasDaEquipeMaximaDeExemplo>;
};
