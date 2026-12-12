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

export type RecorteDaGestao = { readonly regiaoId: string | null };

export type RegiaoDaDiretoria = { readonly id: string; readonly nome: string };

export type LeituraDeExemplo<T> = (recorte?: RecorteDaGestao) => Promise<Resultado<T, { readonly codigo: string }>>;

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
  readonly lerRegioes: LeituraDeExemplo<ReadonlyArray<RegiaoDaDiretoria>>;
  readonly lerPessoasDaEquipeMaxima: LeituraDeExemplo<PessoasDaEquipeMaximaDeExemplo>;
};
