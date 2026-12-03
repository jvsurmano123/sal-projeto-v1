import type { PaginaDoCliente } from '@central/aplicacao';
import { cadastroDeExemplo } from './cadastro.ts';
import { documentosDeExemplo } from './documentos.ts';
import { estoqueDeExemplo } from './estoque.ts';
import { nutricaoDeExemplo } from './nutricao.ts';
import { pastagemDeExemplo } from './pastagem.ts';
import { planosDeExemplo } from './planos.ts';
import { rebanhoDeExemplo } from './rebanho.ts';
import { rotinaDeExemplo } from './rotina.ts';
import { visaoDeExemplo } from './visao.ts';

export const paginaDoClienteDeExemplo: PaginaDoCliente = {
  visao: visaoDeExemplo,
  rebanho: rebanhoDeExemplo,
  nutricao: nutricaoDeExemplo,
  pastagem: pastagemDeExemplo,
  planos: planosDeExemplo,
  estoque: estoqueDeExemplo,
  rotina: rotinaDeExemplo,
  documentos: documentosDeExemplo,
  cadastro: cadastroDeExemplo,
};
