import {
  criarAjustarParametrosDoPasto,
  criarCorrigirCategoriaDoLote,
  criarRegistrarVedacao,
  type CategoriaRevisada,
  type LeitorDoPadraoDoPasto,
  type Leitura,
  type Relogio,
  type RepositorioDeCadastroDoNucleo,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDoCadastroDoNucleo = {
  readonly cadastro: RepositorioDeCadastroDoNucleo;
  readonly padroes: LeitorDoPadraoDoPasto;
  readonly relogio: Relogio;
};

export type CasosDeUsoDoCadastroDoNucleo = {
  readonly ajustarParametrosDoPasto: ReturnType<typeof criarAjustarParametrosDoPasto>;
  readonly registrarVedacao: ReturnType<typeof criarRegistrarVedacao>;
  readonly corrigirCategoriaDoLote: ReturnType<typeof criarCorrigirCategoriaDoLote>;
};

export type LeitorDaCorrecaoPelaChave = (chave: string) => Leitura<CategoriaRevisada | null>;

export type ServidorDoCadastroDoNucleo = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly casosDeUsoDoComando: (chave: string) => CasosDeUsoDoCadastroDoNucleo;
  readonly lerCorrecaoPelaChave: LeitorDaCorrecaoPelaChave;
};

export function ligarCasosDeUsoDoCadastroDoNucleo(
  dependencias: DependenciasDoCadastroDoNucleo,
): CasosDeUsoDoCadastroDoNucleo {
  return {
    ajustarParametrosDoPasto: criarAjustarParametrosDoPasto(dependencias),
    registrarVedacao: criarRegistrarVedacao(dependencias),
    corrigirCategoriaDoLote: criarCorrigirCategoriaDoLote(dependencias),
  };
}
