import type { LeitorVisao } from './visao.ts';
import type { LeitorRebanho } from './rebanho.ts';
import type { LeitorNutricao } from './nutricao.ts';
import type { LeitorPastagem } from './pastagem.ts';
import type { LeitorPlanos } from './planos.ts';
import type { LeitorEstoque } from './estoque.ts';
import type { LeitorRotina } from './rotina.ts';
import type { LeitorDocumentos } from './documentos.ts';
import type { LeitorCadastro } from './cadastro.ts';

export type PaginaDoCliente = {
  readonly visao: LeitorVisao;
  readonly rebanho: LeitorRebanho;
  readonly nutricao: LeitorNutricao;
  readonly pastagem: LeitorPastagem;
  readonly planos: LeitorPlanos;
  readonly estoque: LeitorEstoque;
  readonly rotina: LeitorRotina;
  readonly documentos: LeitorDocumentos;
  readonly cadastro: LeitorCadastro;
};
